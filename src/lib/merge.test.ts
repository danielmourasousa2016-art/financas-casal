import { describe, expect, it } from 'vitest';
import { mergeRemote } from './merge';

const base = { id: 'a', updated_at: '2026-12-19T10:00:00.000Z', value: 1 };

describe('sincronização: junção de versões', () => {
  it('versão do servidor substitui a local sincronizada', () => {
    const r = mergeRemote({ ...base, _pending: 0 as const }, { ...base, value: 2, updated_at: '2026-12-19T11:00:00.000Z' });
    expect(r).toMatchObject({ value: 2, _pending: 0 });
  });
  it('alteração local pendente mais nova é mantida para ser enviada', () => {
    const local: typeof base & { _pending?: 0 | 1 } = { ...base, value: 3, updated_at: '2026-12-19T12:00:00.000Z', _pending: 1 };
    expect(mergeRemote(local, { ...base, value: 2, updated_at: '2026-12-19T11:00:00.000Z' })).toBe(local);
  });
  it('mesmo ID nunca vira dois registros (reenvio offline)', () => {
    const store = new Map<string, typeof base & { _pending?: 0 | 1 }>();
    const local = { ...base, _pending: 1 as const };
    store.set(local.id, local);
    // o mesmo gasto chega duas vezes do servidor (reenvio + tempo real)
    for (let i = 0; i < 2; i++) store.set(base.id, mergeRemote(store.get(base.id), { ...base }));
    expect(store.size).toBe(1);
    expect(store.get('a')?._pending).toBe(0);
  });
});
