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
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <div className="hero rounded-b-[2.5rem] px-6 pt-safe text-center text-white">
        <div className="mx-auto mt-12 flex h-16 w-16 items-center justify-center rounded-3xl bg-white text-2xl font-bold text-emerald-800">R$</div>
        <h1 className="mt-4 text-3xl font-bold tracking-tight">Finanças do Casal</h1>
        <p className="mx-auto mt-2 mb-10 max-w-64 text-emerald-50/90">Os gastos de vocês dois, juntos e sincronizados.</p>
      </div>

      <div className="px-5 pt-6 pb-10">

      {mode !== 'esqueci' && (
        <div className="segment mb-5 grid-cols-2" role="tablist">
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
              className={mode === m ? 'segment-on' : 'segment-off'}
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
    </div>
  );
}
