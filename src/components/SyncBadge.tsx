import { usePendingCount, useSyncState } from '../lib/hooks';
import { IconClock, IconCloudCheck, IconCloudOff } from './Icons';

/** Mostra se está offline e quantos lançamentos ainda não foram sincronizados. */
export function SyncBadge() {
  const { online, syncing, lastError } = useSyncState();
  const pending = usePendingCount();

  if (!online) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900 dark:bg-amber-900/60 dark:text-amber-100">
        <IconCloudOff width={14} height={14} /> Offline{pending ? ` · ${pending} pendente${pending > 1 ? 's' : ''}` : ''}
      </span>
    );
  }
  if (pending > 0) {
    return (
      <span
        title={lastError ?? undefined}
        className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900 dark:bg-amber-900/60 dark:text-amber-100"
      >
        <IconClock width={14} height={14} /> {syncing ? 'Enviando…' : `${pending} não sincronizado${pending > 1 ? 's' : ''}`}
      </span>
    );
  }
  // Tudo certo: só um sinal discreto. O aviso colorido fica para quando há algo pendente.
  const label = syncing ? 'Sincronizando' : 'Sincronizado';
  return (
    <span className="px-1 text-slate-400 dark:text-slate-500" role="img" aria-label={label} title={label}>
      <IconCloudCheck width={20} height={20} className={syncing ? 'animate-pulse' : ''} />
    </span>
  );
}
