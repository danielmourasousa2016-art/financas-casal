// =====================================================================
// pluggy-sync: busca os pagamentos do banco (Open Finance, via Pluggy)
// e coloca na lista "Para conferir" do app.
//
// Roda no Supabase (Edge Functions). As chaves ficam nos segredos do
// Supabase e nunca chegam ao celular nem ao repositório:
//   PLUGGY_CLIENT_ID, PLUGGY_CLIENT_SECRET
//   PLUGGY_ITEM_IDS      um ou mais itemId, separados por vírgula
//   PLUGGY_OWNER_EMAIL   e-mail (do app) da pessoa dona das contas
//
// Só a dona das contas consegue usar. A gravação é feita com o login dela,
// então as regras de segurança (RLS) do banco continuam valendo.
// =====================================================================

export type Env = Record<string, string | undefined>;
type Fetch = typeof fetch;

const PLUGGY = 'https://api.pluggy.ai';
const FIRST_SYNC_DAYS = 7; // primeira busca: última semana
const OVERLAP_DAYS = 7; // nas próximas, volta alguns dias para pegar lançamentos atrasados
const START_DATE = '2026-12-18'; // pedido da família: trazer tudo desde este dia...
const START_DATE_DAYS = 31; // ...enquanto ele for recente (depois, vale só a regra normal)
const MAX_PAGES = 20;
const MAX_COMPANIES = 40; // consultas de CNPJ por busca

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface Party {
  name?: string | null;
  documentNumber?: { value?: string | null } | null;
}

export interface PluggyTransaction {
  id: string;
  description?: string | null;
  descriptionRaw?: string | null;
  amount: number;
  amountInAccountCurrency?: number | null;
  date: string;
  type: string;
  status?: string | null;
  categoryId?: string | null;
  merchant?: { name?: string | null; businessName?: string | null } | null;
  paymentData?: { payer?: Party | null; receiver?: Party | null; paymentMethod?: string | null } | null;
}

export type BankKind = 'gasto' | 'entre_contas' | 'fatura';
export type BankMethod = 'pix' | 'debito' | 'boleto' | 'transferencia' | 'outro';

class SyncError extends Error {
  constructor(
    readonly code: string,
    readonly status = 502,
  ) {
    super(code);
  }
}

/** Data no fuso de São Paulo. Meia-noite UTC exata significa "só a data", sem hora. */
export function localDate(iso: string): string {
  if (/^\d{4}-\d{2}-\d{2}($|T00:00:00(\.0+)?Z$)/.test(iso)) return iso.slice(0, 10);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(iso));
}

function plain(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function method(t: PluggyTransaction, text: string): BankMethod {
  const m = (t.paymentData?.paymentMethod ?? '').toUpperCase();
  if (m === 'PIX' || /\bpix\b/.test(text)) return 'pix';
  if (m === 'BOLETO' || /boleto/.test(text)) return 'boleto';
  if (/debito/.test(text)) return 'debito';
  if (m === 'TED' || m === 'DOC' || /\b(ted|tev|doc|transf\w*)\b/.test(text)) return 'transferencia';
  return 'outro';
}

/** Nome de quem recebeu, quando o banco informa. */
export function counterparty(t: PluggyTransaction): string | null {
  // O Nubank manda o nome dentro da descrição: "Transferência enviada pelo Pix|FULANO".
  const text = [t.description, t.descriptionRaw].find((d) => d?.includes('|'));
  const fromDescription = text ? text.split('|').slice(1).join(' ') : null;
  const name =
    t.paymentData?.receiver?.name || t.merchant?.name || t.merchant?.businessName || fromDescription;
  return name?.trim().slice(0, 140) || null;
}

/** CPF ou CNPJ de quem recebeu, só os números. */
function receiverDocument(t: PluggyTransaction): string {
  return t.paymentData?.receiver?.documentNumber?.value?.replace(/\D/g, '') ?? '';
}

/**
 * Nome público da empresa pelo CNPJ (dados da Receita, via BrasilAPI).
 * Só o CNPJ é enviado: nunca o CPF de uma pessoa, o valor ou a data.
 */
async function companyName(fetchFn: Fetch, cnpj: string): Promise<string | null> {
  try {
    const res = await fetchFn(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const company = (await res.json()) as { nome_fantasia?: string | null; razao_social?: string | null };
    return (company.nome_fantasia?.trim() || company.razao_social?.trim() || '').slice(0, 140) || null;
  } catch {
    return null; // Sem o nome, o pagamento entra do mesmo jeito.
  }
}

function kind(t: PluggyTransaction, text: string): BankKind {
  const category = t.categoryId ?? '';
  const payer = t.paymentData?.payer?.documentNumber?.value?.replace(/\D/g, '');
  const receiver = receiverDocument(t);
  if (category.startsWith('04') || category.startsWith('03') || (payer && payer === receiver)) return 'entre_contas';
  if (category === '05100000' || /fatura|cartao de credito/.test(text)) return 'fatura';
  return 'gasto';
}

/** Converte um lançamento da Pluggy para a tabela do app. null = não é um pagamento concluído. */
export function toRow(t: PluggyTransaction, bank: string, familyId: string, ownerId: string) {
  if (t.type !== 'DEBIT' || (t.status && t.status !== 'POSTED')) return null;
  const cents = Math.round(Math.abs(t.amountInAccountCurrency ?? t.amount) * 100);
  if (!(cents > 0 && cents <= 100_000_000)) return null;
  const raw = (t.descriptionRaw || t.description || '').trim();
  const text = plain(`${raw} ${t.description ?? ''}`);
  return {
    id: t.id,
    family_id: familyId,
    owner_id: ownerId,
    bank: bank.slice(0, 60),
    occurred_on: localDate(t.date),
    amount_cents: cents,
    description: (t.description || raw).split('|')[0].trim().slice(0, 140) || 'Pagamento',
    counterparty: counterparty(t),
    method: method(t, text),
    kind: kind(t, text),
    bank_category: t.categoryId ?? null,
  };
}

const BANKS: Record<string, string> = {
  '001': 'Banco do Brasil', '033': 'Banco Santander', '077': 'Banco Inter', '104': 'Caixa',
  '237': 'Banco Bradesco', '260': 'Nubank', '290': 'PagBank (PagSeguro)', '323': 'Mercado Pago',
  '336': 'Banco C6', '341': 'Itaú Unibanco', '380': 'PicPay', '748': 'Sicredi', '756': 'Sicoob',
};

/**
 * Nome do banco. Na conexão pessoal o conector se chama sempre "MeuPluggy",
 * então o banco vem do código no início de transferNumber ("104/0001/12345-6").
 */
export function bankName(
  account: { bankData?: { transferNumber?: string | null } | null },
  connector?: string | null,
): string {
  const code = account.bankData?.transferNumber?.split('/')[0].trim().padStart(3, '0') ?? '';
  if (BANKS[code]) return BANKS[code];
  return connector && !/^meu\s?pluggy$/i.test(connector) ? connector : 'Banco';
}

export function daysBefore(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);
}

async function pluggy(fetchFn: Fetch, path: string, init: RequestInit): Promise<any> {
  const res = await fetchFn(`${PLUGGY}${path}`, init);
  if (res.ok) return res.json();
  // Só o endereço e o código vão para o log: nunca chaves nem dados do extrato.
  console.error(`Pluggy respondeu ${res.status} em ${path.split('?')[0].split('/').slice(0, 3).join('/')}`);
  if (path === '/auth' || res.status === 401 || res.status === 403) throw new SyncError('PLUGGY_CHAVE');
  if (res.status === 404 || res.status === 400) throw new SyncError('PLUGGY_CONEXAO');
  throw new SyncError('PLUGGY_FORA');
}

async function run(req: Request, env: Env, fetchFn: Fetch, today: string) {
  const need = (name: string) => {
    const value = env[name]?.trim();
    if (!value) throw new SyncError(`FALTA_${name}`, 500);
    return value;
  };
  const token = req.headers.get('authorization') ?? '';
  const apikey = req.headers.get('apikey') ?? '';
  if (!/^bearer .+/i.test(token) || !apikey) throw new SyncError('NAO_AUTENTICADO', 401);

  // 1. Quem está chamando? O próprio Supabase confere o login.
  const base = need('SUPABASE_URL');
  const headers = { apikey, authorization: token, 'content-type': 'application/json' };
  const who = await fetchFn(`${base}/auth/v1/user`, { headers });
  if (!who.ok) throw new SyncError('NAO_AUTENTICADO', 401);
  const user = (await who.json()) as { id?: string; email?: string };
  if (!user.id || user.email?.toLowerCase() !== need('PLUGGY_OWNER_EMAIL').toLowerCase()) {
    throw new SyncError('NAO_E_DONO', 403);
  }

  const rest = async (path: string, init: RequestInit = {}) => {
    const res = await fetchFn(`${base}/rest/v1/${path}`, { ...init, headers: { ...headers, ...init.headers } });
    if (!res.ok) {
      const body = await res.text();
      console.error(`Banco respondeu ${res.status} em ${path.split('?')[0]}`);
      throw new SyncError(/PGRST205|42P01/.test(body) ? 'FALTA_TABELA' : 'BANCO_DO_APP', 500);
    }
    const body = await res.text();
    return body ? JSON.parse(body) : [];
  };

  const [profile] = await rest(`profiles?select=family_id&user_id=eq.${user.id}`);
  if (!profile?.family_id) throw new SyncError('SEM_FAMILIA', 409);

  // 2. Entra na Pluggy.
  const items = need('PLUGGY_ITEM_IDS').split(/[\s,;]+/).filter(Boolean);
  if (items.some((i) => !/^[0-9a-f-]{36}$/i.test(i))) throw new SyncError('PLUGGY_CONEXAO', 500);
  const { apiKey } = await pluggy(fetchFn, '/auth', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ clientId: need('PLUGGY_CLIENT_ID'), clientSecret: need('PLUGGY_CLIENT_SECRET') }),
  });
  const auth = { headers: { 'X-API-KEY': apiKey as string } };

  // 3. Busca os pagamentos das contas (cartão de crédito fica de fora por enquanto).
  const rows: NonNullable<ReturnType<typeof toRow>>[] = [];
  const documents = new Map<string, string>(); // lançamento -> CPF/CNPJ, só dos que vieram sem nome
  let updatedAt: string | null = null;
  let needsAttention = false;
  for (const itemId of items) {
    // Informativo: se este dado não estiver disponível, a busca continua.
    const item = await pluggy(fetchFn, `/items/${itemId}`, auth).catch(() => null);
    if (item?.lastUpdatedAt && (!updatedAt || item.lastUpdatedAt < updatedAt)) updatedAt = item.lastUpdatedAt;
    if (['LOGIN_ERROR', 'OUTDATED', 'WAITING_USER_INPUT'].includes(item?.status)) needsAttention = true;

    const accounts = await pluggy(fetchFn, `/accounts?itemId=${itemId}`, auth);
    for (const account of accounts.results ?? []) {
      if (account.type !== 'BANK') continue;
      const name = bankName(account, item?.connector?.name);
      const [last] = await rest(
        `bank_transactions?select=occurred_on&owner_id=eq.${user.id}&bank=eq.${encodeURIComponent(name.slice(0, 60))}&order=occurred_on.desc&limit=1`,
      );
      const usual = last ? daysBefore(last.occurred_on, OVERLAP_DAYS) : daysBefore(today, FIRST_SYNC_DAYS);
      const from = START_DATE < usual && START_DATE >= daysBefore(today, START_DATE_DAYS) ? START_DATE : usual;
      let query: string | null = `?accountId=${encodeURIComponent(account.id)}&dateFrom=${from}`;
      for (let page = 0; query; page++) {
        // Melhor avisar do que importar só uma parte sem ninguém saber.
        if (page >= MAX_PAGES) throw new SyncError('PLUGGY_FORA');
        const data: any = await pluggy(fetchFn, `/v2/transactions${query}`, auth);
        for (const t of data.results ?? []) {
          const row = toRow(t, name, profile.family_id, user.id);
          if (!row) continue;
          rows.push(row);
          const document = receiverDocument(t);
          if (!row.counterparty && document) documents.set(row.id, document);
        }
        query = data.next ?? null;
      }
    }
  }

  // 4. Veio só o CNPJ? Procura o nome da empresa (apenas nos pagamentos que ainda não estão na lista).
  const unnamed = rows.filter((r) => documents.get(r.id)?.length === 14 && r.kind === 'gasto');
  if (unnamed.length) {
    const known: { id: string; counterparty: string | null }[] = await rest(
      `bank_transactions?select=id,counterparty&id=in.(${unnamed.map((r) => r.id).join(',')})`,
    );
    const saved = new Map(known.map((k) => [k.id, k.counterparty]));
    const fresh = unnamed.filter((r) => !saved.has(r.id));
    const cnpjs = [...new Set(fresh.map((r) => documents.get(r.id)!))].slice(0, MAX_COMPANIES);
    const names = new Map(await Promise.all(cnpjs.map(async (c) => [c, await companyName(fetchFn, c)] as const)));
    for (const r of unnamed) r.counterparty = saved.get(r.id) ?? names.get(documents.get(r.id)!) ?? null;
  }

  // 5. Guarda só os que ainda não estão na lista (o ID evita repetir e preserva o que já foi conferido).
  let added: unknown[] = [];
  if (rows.length) {
    added = await rest('bank_transactions?on_conflict=id&select=id', {
      method: 'POST',
      headers: { prefer: 'resolution=ignore-duplicates,return=representation' },
      body: JSON.stringify(rows),
    });
  }
  const pix = rows.filter((r) => r.method === 'pix');
  return {
    added: added.length,
    found: rows.length,
    pix: pix.length,
    pixWithName: pix.filter((r) => r.counterparty).length,
    pixDocumentOnly: pix.filter((r) => !r.counterparty && documents.has(r.id)).length,
    updatedAt,
    needsAttention,
  };
}

export async function handle(req: Request, env: Env, fetchFn: Fetch = fetch, now = new Date()): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const reply = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });
  if (req.method !== 'POST') return reply({ error: 'METODO' }, 405);
  try {
    return reply(await run(req, env, fetchFn, localDate(now.toISOString())));
  } catch (err) {
    if (err instanceof SyncError) return reply({ error: err.code }, err.status);
    console.error('Erro inesperado', err instanceof Error ? err.name : '');
    return reply({ error: 'INESPERADO' }, 500);
  }
}

const deno = (globalThis as any).Deno;
if (deno?.serve) deno.serve((req: Request) => handle(req, deno.env.toObject()));
