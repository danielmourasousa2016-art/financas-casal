import type { PendingFlag } from './types';

interface Versioned {
  id: string;
  updated_at: string;
  _pending?: PendingFlag;
}

/**
 * Decide qual versão guardar no aparelho quando chega uma versão do servidor.
 * Regra: se existe uma alteração local pendente mais nova, ela vence (será enviada depois);
 * caso contrário vale a versão do servidor. Como o ID é o mesmo, nunca há duplicação.
 */
export function mergeRemote<T extends Versioned>(local: T | undefined, remote: T): T {
  if (local && local._pending === 1 && local.updated_at > remote.updated_at) {
    return local;
  }
  return { ...remote, _pending: 0 };
}

/** Remove os campos que só existem no aparelho antes de enviar ao servidor. */
export function toServer<T extends { _pending?: PendingFlag }>(row: T): Omit<T, '_pending'> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { _pending, ...rest } = row;
  return rest;
}
