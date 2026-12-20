import { usePendingCount, useSyncState } from '../lib/hooks';
import { IconCloudOff, IconClock } from './Icons';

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
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-900 dark:bg-emerald-900/60 dark:text-emerald-100">
      {syncing ? 'Sincronizando…' : 'Sincronizado'}
    </span>
  );
}
