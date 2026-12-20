import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Layout } from '../components/Layout';
import { useToast } from '../components/Toast';
import { useAuth, useFamily } from '../context/AuthContext';
import { useFamilyRow, useMembers } from '../lib/hooks';
import { supabase } from '../lib/supabase';
import { friendlyError } from '../lib/errors';
import { db } from '../lib/db';

export default function FamilyPage() {
  const { familyId, userId, profile } = useFamily();
  const { refreshProfile } = useAuth();
  const family = useFamilyRow(familyId);
  const members = useMembers(familyId);
  const toast = useToast();
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [myName, setMyName] = useState(profile.display_name);
  const [famName, setFamName] = useState<string | null>(null);
  const familyName = useLiveQuery(async () => (await db.families.get(familyId))?.name, [familyId]);

  async function generate() {
    setBusy(true);
    setError(null);
    const { data, error } = await supabase.rpc('create_invite');
    setBusy(false);
    if (error) return setError(friendlyError(error));
    setCode(data as string);
  }

  async function shareCode() {
    if (!code) return;
    const text = `Entre na nossa família no app Finanças do Casal: ${window.location.origin}\nCrie sua conta e use o código ${code} (vale por 7 dias e só pode ser usado uma vez).`;
    if (navigator.share) {
      try { await navigator.share({ text }); return; } catch { /* cancelado */ }
    }
    await navigator.clipboard?.writeText(code);
    toast('Código copiado.');
  }

  async function saveMyName(e: FormEvent) {
    e.preventDefault();
    const n = myName.trim();
    if (!n) return;
    const { error } = await supabase.from('profiles').update({ display_name: n }).eq('user_id', userId);
    if (error) return toast(friendlyError(error), 'erro');
    await db.members.update(userId, { display_name: n });
    await refreshProfile();
    toast('Nome atualizado.');
  }

  async function saveFamilyName(e: FormEvent) {
    e.preventDefault();
    const n = (famName ?? '').trim();
    if (!n) return;
    const { error } = await supabase.from('families').update({ name: n }).eq('id', familyId);
    if (error) return toast(friendlyError(error), 'erro');
    await db.families.update(familyId, { name: n });
    setFamName(null);
    toast('Nome da família atualizado.');
  }

  return (
    <Layout title="Família" back>
      <section className="card">
        <h2 className="font-semibold">Membros</h2>
        <ul className="mt-2 space-y-1">
          {members.map((m) => (
            <li key={m.user_id} className="flex min-h-10 items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 font-semibold text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100">
                {m.display_name.slice(0, 1).toUpperCase()}
              </span>
              {m.display_name} {m.user_id === userId && <span className="text-sm text-slate-500">(você)</span>}
            </li>
          ))}
        </ul>
        {members.length < 2 && (
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
            Ainda falta a outra pessoa. Gere um código abaixo e envie para ela.
          </p>
        )}
      </section>

      <section className="card mt-4">
        <h2 className="font-semibold">Convidar</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          O código vale por 7 dias e só pode ser usado uma vez. A pessoa cria a conta dela e escolhe "Tenho um código".
        </p>
        {code ? (
          <div className="mt-3 text-center">
            <div className="rounded-xl bg-slate-100 py-4 font-mono text-3xl font-bold tracking-[0.3em] dark:bg-slate-800">{code}</div>
            <button className="btn-primary mt-3 w-full" onClick={() => void shareCode()}>Enviar código</button>
          </div>
        ) : (
          <button className="btn-primary mt-3 w-full" onClick={() => void generate()} disabled={busy}>
            {busy ? 'Gerando…' : 'Gerar código de convite'}
          </button>
        )}
        {error && <div className="error-box mt-3" role="alert">{error}</div>}
      </section>

      <form onSubmit={saveMyName} className="card mt-4 space-y-2">
        <label className="label" htmlFor="meunome">Seu nome no app</label>
        <div className="flex gap-2">
          <input id="meunome" className="input" value={myName} onChange={(e) => setMyName(e.target.value)} maxLength={40} />
          <button className="btn-secondary">Salvar</button>
        </div>
      </form>

      <form onSubmit={saveFamilyName} className="card mt-4 space-y-2">
        <label className="label" htmlFor="famnome">Nome da família</label>
        <div className="flex gap-2">
          <input id="famnome" className="input" value={famName ?? familyName ?? family?.name ?? ''} onChange={(e) => setFamName(e.target.value)} maxLength={60} />
          <button className="btn-secondary">Salvar</button>
        </div>
      </form>
    </Layout>
  );
}
