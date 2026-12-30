import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { ConfirmDialog } from '../components/ConfirmDialog';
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

  const row = 'flex min-h-14 items-center justify-between px-4 py-3';

  return (
    <Layout title="Ajustes">
      <div className="card p-0">
        <Link to="/ajustes/categorias" className={row}>
          <span>🏷️ Categorias</span><span className="text-slate-400">›</span>
        </Link>
        <div className="border-t border-slate-100 dark:border-slate-800" />
        <Link to="/banco" className={row}>
          <span>🏦 Pagamentos do banco</span><span className="text-slate-400">›</span>
        </Link>
        <div className="border-t border-slate-100 dark:border-slate-800" />
        <Link to="/ajustes/familia" className={row}>
          <span>👨‍👩 Família {family ? <span className="text-slate-500">· {family.name}</span> : null}</span><span className="text-slate-400">›</span>
        </Link>
      </div>

      <div className="card mt-4">
        <h2 className="font-semibold">Aparência</h2>
        <div className="mt-3 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Tema">
          {(['claro', 'escuro', 'sistema'] as Theme[]).map((t) => (
            <button
              key={t}
              role="radio"
              aria-checked={theme === t}
              className={theme === t ? 'chip-on justify-center' : 'chip-off justify-center'}
              onClick={() => { setTheme(t); applyTheme(t); }}
            >
              {t === 'claro' ? '☀️ Claro' : t === 'escuro' ? '🌙 Escuro' : '📱 Sistema'}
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
        <p>Conectado como <strong>{profile.display_name}</strong></p>
        <p className="text-slate-500">{session?.user.email}</p>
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
