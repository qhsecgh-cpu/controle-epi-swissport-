import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export default function Usuarios({ profile }) {
  const [usuarios, setUsuarios] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function load() {
    const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
    if (error) setError(error.message);
    else setUsuarios(data || []);
  }

  useEffect(() => { load(); }, []);

  if (profile.role !== 'admin') return <p>Acesso restrito ao administrador.</p>;

  async function updateUser(id, changes) {
    setMessage(''); setError('');
    const { error } = await supabase.from('profiles').update(changes).eq('id', id);
    if (error) setError(error.message);
    else {
      setMessage('Usuário atualizado.');
      load();
    }
  }

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h1>Usuários</h1>
          <p>Libere acessos e defina o perfil de cada usuário.</p>
        </div>
      </div>

      <div className="card info-card">
        <strong>Como criar usuários?</strong>
        <p>O funcionário acessa a tela inicial, clica em “Criar acesso” e informa e-mail/senha. Depois ele aparecerá aqui como inativo. O administrador libera o acesso e define se será Entregador ou Administrador.</p>
      </div>

      {message && <div className="alert success">{message}</div>}
      {error && <div className="alert error">{error}</div>}

      <div className="card">
        <h2>Lista de usuários</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Status</th><th>Ações</th></tr></thead>
            <tbody>
              {usuarios.map(u => (
                <tr key={u.id}>
                  <td>{u.nome || '-'}</td>
                  <td>{u.email}</td>
                  <td>
                    <select value={u.role} onChange={e => updateUser(u.id, { role: e.target.value })}>
                      <option value="entregador">Entregador</option>
                      <option value="admin">Administrador</option>
                    </select>
                  </td>
                  <td>{u.ativo ? 'Ativo' : 'Inativo'}</td>
                  <td>
                    <button className={`btn small ${u.ativo ? 'ghost' : ''}`} onClick={() => updateUser(u.id, { ativo: !u.ativo })}>
                      {u.ativo ? 'Bloquear' : 'Liberar'}
                    </button>
                  </td>
                </tr>
              ))}
              {!usuarios.length && <tr><td colSpan="5">Nenhum usuário encontrado.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
