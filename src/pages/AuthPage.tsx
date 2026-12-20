import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { friendlyError } from '../lib/errors';

type Mode = 'entrar' | 'criar' | 'esqueci';

export default function AuthPage() {
  const [mode, setMode] = useState<Mode>('entrar');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!email.includes('@')) return setError('Digite um e-mail válido.');
    if (mode !== 'esqueci' && password.length < 6) return setError('A senha precisa ter pelo menos 6 caracteres.');
    if (mode === 'criar' && !name.trim()) return setError('Digite seu nome (é o que aparece em "quem gastou").');
    setBusy(true);
    try {
      if (mode === 'entrar') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else if (mode === 'criar') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: name.trim() }, emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        if (!data.session) {
          setInfo('Conta criada! Enviamos um e-mail de confirmação. Abra o link do e-mail e depois volte aqui para entrar.');
          setMode('entrar');
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/redefinir-senha`,
        });
        if (error) throw error;
        setInfo('Se existir uma conta com este e-mail, você receberá um link para criar uma nova senha.');
      }
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <div className="mb-8 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-600 text-2xl font-bold text-white">R$</div>
        <h1 className="mt-4 text-2xl font-bold">Finanças do Casal</h1>
        <p className="mt-1 text-slate-600 dark:text-slate-400">Os gastos de vocês dois, juntos e sincronizados.</p>
      </div>

      {mode !== 'esqueci' && (
        <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-200 p-1 dark:bg-slate-800" role="tablist">
          {(['entrar', 'criar'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => {
                setMode(m);
                setError(null);
              }}
              className={`min-h-11 rounded-lg font-semibold ${mode === m ? 'bg-white shadow dark:bg-slate-950' : 'text-slate-600 dark:text-slate-400'}`}
            >
              {m === 'entrar' ? 'Entrar' : 'Criar conta'}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={submit} className="space-y-4" noValidate>
        {mode === 'esqueci' && <h2 className="text-lg font-semibold">Recuperar senha</h2>}
        {mode === 'criar' && (
          <div>
            <label className="label" htmlFor="nome">Seu nome</label>
            <input id="nome" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" maxLength={40} placeholder="Ex.: Daniel" />
          </div>
        )}
        <div>
          <label className="label" htmlFor="email">E-mail</label>
          <input id="email" className="input" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@exemplo.com" />
        </div>
        {mode !== 'esqueci' && (
          <div>
            <label className="label" htmlFor="senha">Senha</label>
            <input
              id="senha"
              className="input"
              type="password"
              autoComplete={mode === 'criar' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo de 6 caracteres"
            />
          </div>
        )}

        {error && <div className="error-box" role="alert">{error}</div>}
        {info && <div className="info-box" role="status">{info}</div>}

        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? 'Aguarde…' : mode === 'entrar' ? 'Entrar' : mode === 'criar' ? 'Criar conta' : 'Enviar link'}
        </button>

        {mode === 'entrar' && (
          <button type="button" className="btn-ghost w-full" onClick={() => setMode('esqueci')}>
            Esqueci minha senha
          </button>
        )}
        {mode === 'esqueci' && (
          <button type="button" className="btn-ghost w-full" onClick={() => setMode('entrar')}>
            Voltar para entrar
          </button>
        )}
      </form>

      <p className="mt-8 text-center text-sm text-slate-500 dark:text-slate-400">
        Recebeu um código de convite? Crie sua conta (ou entre) e depois escolha <strong>"Tenho um código"</strong>.
      </p>
    </div>
  );
}
