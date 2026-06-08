import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';

export default function Login() {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [nome, setNome] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');

    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password: senha,
          options: { data: { nome } }
        });
        if (error) throw error;
        setMessage('Acesso criado. Se este for o primeiro usuário, ele será administrador. Caso contrário, aguarde liberação do administrador.');
      }
    } catch (err) {
      setError(err.message || 'Falha ao acessar o sistema.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={submit}>
        <div className="login-logo"><ShieldCheck size={34} /></div>
        <h1>Controle de EPI</h1>
        <p className="muted">Acesse para registrar entregas e controlar estoque.</p>

        {mode === 'signup' && (
          <label>
            Nome
            <input value={nome} onChange={e => setNome(e.target.value)} placeholder="Seu nome" />
          </label>
        )}

        <label>
          E-mail
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="email@empresa.com" required />
        </label>

        <label>
          Senha
          <input type="password" value={senha} onChange={e => setSenha(e.target.value)} placeholder="Sua senha" minLength={6} required />
        </label>

        {error && <div className="alert error">{error}</div>}
        {message && <div className="alert success">{message}</div>}

        <button className="btn full" disabled={loading}>
          {loading ? 'Processando...' : mode === 'login' ? 'Entrar' : 'Criar acesso'}
        </button>

        <button type="button" className="link-btn" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>
          {mode === 'login' ? 'Criar primeiro acesso / solicitar acesso' : 'Já tenho acesso'}
        </button>
      </form>
    </div>
  );
}
