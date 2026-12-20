import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { friendlyError } from '../lib/errors';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';

export default function FamilySetupPage() {
  const { profile, refreshProfile, signOut } = useAuth();
  const toast = useToast();
  const [mode, setMode] = useState<'escolher' | 'criar' | 'entrar'>('escolher');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function createFamily(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.rpc('create_family', { p_name: name.trim() || 'Nossa família' });
    setBusy(false);
    if (error) return setError(friendlyError(error));
    toast('Família criada! Agora convide a outra pessoa em Ajustes > Família.');
    await refreshProfile();
  }

  async function joinFamily(e: FormEvent) {
    e.preventDefault();
    const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length !== 8) return setError('O código tem 8 letras e números. Confira e tente de novo.');
    setBusy(true);
    setError(null);
    const { error } = await supabase.rpc('join_family', { p_code: clean });
    setBusy(false);
    if (error) return setError(friendlyError(error));
    toast('Pronto! Você entrou na família.');
    await refreshProfile();
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <h1 className="text-2xl font-bold">Olá, {profile?.display_name ?? 'tudo bem'}!</h1>
      <p className="mt-1 text-slate-600 dark:text-slate-400">
        Para começar, crie a família do casal ou entre com o código que a outra pessoa gerou.
      </p>

      {mode === 'escolher' && (
        <div className="mt-6 space-y-3">
          <button className="card w-full text-left" onClick={() => setMode('criar')}>
            <div className="text-lg font-semibold">🏡 Criar família</div>
            <div className="text-sm text-slate-600 dark:text-slate-400">Sou o primeiro a usar. Vou convidar a outra pessoa depois.</div>
          </button>
          <button className="card w-full text-left" onClick={() => setMode('entrar')}>
            <div className="text-lg font-semibold">🔑 Tenho um código</div>
            <div className="text-sm text-slate-600 dark:text-slate-400">A outra pessoa já criou a família e me passou um código.</div>
          </button>
        </div>
      )}

      {mode === 'criar' && (
        <form onSubmit={createFamily} className="mt-6 space-y-4">
          <div>
            <label className="label" htmlFor="fam">Nome da família</label>
            <input id="fam" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Daniel e Ana" maxLength={60} autoFocus />
          </div>
          {error && <div className="error-box" role="alert">{error}</div>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'Criando…' : 'Criar família'}</button>
          <button type="button" className="btn-ghost w-full" onClick={() => { setMode('escolher'); setError(null); }}>Voltar</button>
        </form>
      )}

      {mode === 'entrar' && (
        <form onSubmit={joinFamily} className="mt-6 space-y-4">
          <div>
            <label className="label" htmlFor="cod">Código de convite</label>
            <input
              id="cod"
              className="input text-center font-mono text-2xl tracking-[0.3em] uppercase"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="ABCD2345"
              maxLength={9}
              autoCapitalize="characters"
              autoComplete="one-time-code"
              autoFocus
            />
          </div>
          {error && <div className="error-box" role="alert">{error}</div>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'Entrando…' : 'Entrar na família'}</button>
          <button type="button" className="btn-ghost w-full" onClick={() => { setMode('escolher'); setError(null); }}>Voltar</button>
        </form>
      )}

      <button className="btn-ghost mt-10" onClick={() => void signOut()}>Sair da conta</button>
    </div>
  );
}
