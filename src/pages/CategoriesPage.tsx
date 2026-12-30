import { useState, type FormEvent } from 'react';
import { Layout } from '../components/Layout';
import { IconArchive, IconEdit } from '../components/Icons';
import { useToast } from '../components/Toast';
import { useFamily } from '../context/AuthContext';
import { useCategories } from '../lib/hooks';
import { createCategory, updateCategory } from '../lib/repo';
import type { Category } from '../lib/types';

const EMOJIS = ['🏷️', '🛒', '🍕', '🏠', '💡', '🚗', '💊', '📚', '🎉', '👕', '📺', '🐾', '🎁', '📦', '👶', '💄', '✈️', '⛽', '🏋️', '🍺', '☕', '🧹', '🔧', '💼'];

export default function CategoriesPage() {
  const { familyId } = useFamily();
  const all = useCategories(familyId, true);
  const active = all.filter((c) => !c.archived_at);
  const archived = all.filter((c) => c.archived_at);
  const toast = useToast();
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('🏷️');
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);

  async function add(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await createCategory(familyId, name, icon);
      toast(`Categoria "${name.trim()}" criada.`);
      setName('');
      setIcon('🏷️');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível criar.');
    }
  }

  return (
    <Layout title="Categorias" back>
      <form onSubmit={add} className="card space-y-3">
        <h2 className="font-semibold">Nova categoria</h2>
        <div className="flex gap-2">
          <select className="input w-20 text-center text-xl" value={icon} onChange={(e) => setIcon(e.target.value)} aria-label="Ícone">
            {EMOJIS.map((em) => <option key={em} value={em}>{em}</option>)}
          </select>
          <input className="input" placeholder="Ex.: Filhos" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} aria-label="Nome da categoria" />
        </div>
        {error && <div className="error-box" role="alert">{error}</div>}
        <button className="btn-primary w-full" disabled={!name.trim()}>Criar categoria</button>
      </form>

      <h2 className="mt-6 px-1 font-semibold">Em uso ({active.length})</h2>
      <div className="card mt-2 divide-y divide-slate-100 p-0 dark:divide-white/5">
        {active.map((c) => (
          <CategoryItem key={c.id} category={c} editing={editing === c.id} onEdit={() => setEditing(c.id)} onDone={() => setEditing(null)} />
        ))}
      </div>

      {archived.length > 0 && (
        <>
          <h2 className="mt-6 px-1 font-semibold">Arquivadas ({archived.length})</h2>
          <p className="px-1 text-sm text-slate-500">Não aparecem no lançamento, mas continuam nos relatórios antigos.</p>
          <div className="card mt-2 divide-y divide-slate-100 p-0 dark:divide-white/5">
            {archived.map((c) => (
              <div key={c.id} className="flex min-h-14 items-center gap-3 px-4 py-2 text-slate-500">
                <span className="text-xl">{c.icon}</span>
                <span className="flex-1">{c.name}</span>
                <button
                  className="btn-ghost min-h-10 text-sm"
                  onClick={() => void updateCategory(c.id, { archived_at: null }).then(() => toast(`"${c.name}" voltou a ser usada.`))}
                >
                  Reativar
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </Layout>
  );
}

function CategoryItem({ category, editing, onEdit, onDone }: { category: Category; editing: boolean; onEdit: () => void; onDone: () => void }) {
  const [name, setName] = useState(category.name);
  const [icon, setIcon] = useState(category.icon);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  const isOutros = category.slug === 'outros';

  async function save(e: FormEvent) {
    e.preventDefault();
    try {
      await updateCategory(category.id, { name, icon });
      setError(null);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível renomear.');
    }
  }

  if (editing) {
    return (
      <form onSubmit={save} className="space-y-2 px-4 py-3">
        <div className="flex gap-2">
          <select className="input w-20 text-center text-xl" value={icon} onChange={(e) => setIcon(e.target.value)} aria-label="Ícone">
            {[...new Set([icon, ...EMOJIS])].map((em) => <option key={em} value={em}>{em}</option>)}
          </select>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoFocus aria-label="Nome" />
        </div>
        {error && <div className="error-box">{error}</div>}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn-secondary" onClick={() => { setName(category.name); setIcon(category.icon); setError(null); onDone(); }}>Cancelar</button>
          <button className="btn-primary">Salvar</button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex min-h-14 items-center gap-3 px-4 py-2">
      <span className="tile" style={{ backgroundColor: `${category.color}1f` }} aria-hidden>{category.icon}</span>
      <span className="min-w-0 flex-1 font-medium">{category.name}</span>
      <button className="btn-ghost min-h-11 px-3 text-slate-500 dark:text-slate-400" onClick={onEdit} aria-label={`Renomear ${category.name}`} title="Renomear">
        <IconEdit width={20} height={20} />
      </button>
      {!isOutros && (
        <button
          className="btn-ghost -ml-3 min-h-11 px-3 text-slate-500 dark:text-slate-400"
          aria-label={`Arquivar ${category.name}`}
          title="Arquivar"
          onClick={() =>
            void updateCategory(category.id, { archived_at: new Date().toISOString() }).then(() => toast(`"${category.name}" arquivada.`, 'info'))
          }
        >
          <IconArchive width={20} height={20} />
        </button>
      )}
    </div>
  );
}
