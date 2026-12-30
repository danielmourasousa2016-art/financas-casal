import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { IconBank, IconChevron, IconPeople, IconTag } from '../components/Icons';
import { useAuth, useFamily } from '../context/AuthContext';
import { useFamilyRow, usePendingCount, useSyncState } from '../lib/hooks';
import { applyTheme, getTheme, type Theme } from '../lib/theme';
import { sync } from '../lib/sync';

export default function SettingsPage() {
  const { familyId, profile } = useFamily();
  const { signOut, session } = useAuth();
  const family = useFamilyRow(familyId);
  const pending = usePendingCount();
  const { online, lastSyncAt, lastError } = useSyncState();
  const [theme, setTheme] = useState<Theme>(getTheme());
  const [confirmExit, setConfirmExit] = useState(false);

  const row = 'flex min-h-16 items-center gap-3 px-4 py-2';

  return (
    <Layout title="Ajustes">
      <div className="card p-0">
        <Link to="/ajustes/categorias" className={row}>
          <RowLabel icon={<IconTag />}>Categorias</RowLabel>
        </Link>
        <div className="ml-18 border-t border-slate-100 dark:border-white/5" />
        <Link to="/banco" className={row}>
          <RowLabel icon={<IconBank />}>Pagamentos do banco</RowLabel>
        </Link>
        <div className="ml-18 border-t border-slate-100 dark:border-white/5" />
        <Link to="/ajustes/familia" className={row}>
          <RowLabel icon={<IconPeople />} detail={family?.name}>Família</RowLabel>
        </Link>
      </div>

      <div className="card mt-4">
        <h2 className="font-semibold">Aparência</h2>
        <div className="segment mt-3 grid-cols-3" role="radiogroup" aria-label="Tema">
          {(['claro', 'escuro', 'sistema'] as Theme[]).map((t) => (
            <button
              key={t}
              role="radio"
              aria-checked={theme === t}
              className={theme === t ? 'segment-on' : 'segment-off'}
              onClick={() => { setTheme(t); applyTheme(t); }}
            >
              {t === 'claro' ? 'Claro' : t === 'escuro' ? 'Escuro' : 'Automático'}
            </button>
          ))}
        </div>
      </div>

      <div className="card mt-4 text-sm">
        <h2 className="text-base font-semibold">Sincronização</h2>
        <p className="mt-2">{online ? 'Conectado à internet.' : 'Sem internet: os gastos ficam guardados no celular e são enviados quando a conexão voltar.'}</p>
        <p className="mt-1">{pending === 0 ? 'Tudo sincronizado.' : `${pending} lançamento(s) aguardando envio.`}</p>
        {lastSyncAt && <p className="mt-1 text-slate-500">Última sincronização: {new Date(lastSyncAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</p>}
        {lastError && online && <p className="mt-1 text-red-600 dark:text-red-400">Último erro: {lastError}</p>}
        <button className="btn-secondary mt-3 w-full" onClick={() => void sync.syncNow()}>Sincronizar agora</button>
      </div>

      <div className="card mt-4 text-sm">
        <div className="flex items-center gap-3">
          <span className="tile bg-emerald-700 font-bold text-white dark:bg-emerald-400 dark:text-emerald-950" aria-hidden>{profile.display_name.slice(0, 1).toUpperCase()}</span>
          <span className="min-w-0">
            <span className="block text-slate-500 dark:text-slate-400">Conectado como</span>
            <span className="block text-base font-semibold">{profile.display_name}</span>
            <span className="block truncate text-slate-500 dark:text-slate-400">{session?.user.email}</span>
          </span>
        </div>
        <button className="btn-secondary mt-3 w-full text-red-600 dark:text-red-400" onClick={() => setConfirmExit(true)}>Sair</button>
      </div>

      <ConfirmDialog
        open={confirmExit}
        title="Sair da conta?"
        message={
          pending > 0
            ? `Atenção: ${pending} lançamento(s) ainda não foram enviados e serão perdidos se você sair agora. Conecte-se à internet e espere sincronizar.`
            : 'Os dados continuam salvos na nuvem. É só entrar de novo para ver tudo.'
        }
        confirmLabel="Sair"
        danger={pending > 0}
        onConfirm={() => void signOut()}
        onCancel={() => setConfirmExit(false)}
      />
    </Layout>
  );
}

function RowLabel({ icon, detail, children }: { icon: ReactNode; detail?: string; children: ReactNode }) {
  return (
    <>
      <span className="tile bg-emerald-50 text-emerald-700 dark:bg-emerald-400/12 dark:text-emerald-300">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{children}</span>
        {detail && <span className="block truncate text-sm text-slate-500 dark:text-slate-400">{detail}</span>}
      </span>
      <IconChevron width={18} height={18} className="text-slate-400" />
    </>
  );
}
