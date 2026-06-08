import { useEffect, useState } from 'react';
import { downloadAlertPng } from '../lib/png';
import { formatDateTime, supabase } from '../lib/supabase';

export default function Alertas({ profile }) {
  const [alertas, setAlertas] = useState([]);
  const [status, setStatus] = useState('aberto');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function load() {
    setError('');
    const { data, error } = await supabase
      .from('alertas')
      .select('*, epis(descricao, ca, tamanho), colaboradores(nome, matricula, area, funcao)')
      .eq('status', status)
      .order('created_at', { ascending: false });
    if (error) setError(error.message);
    else setAlertas(data || []);
  }

  useEffect(() => { load(); }, [status]);

  if (profile.role !== 'admin') return <p>Acesso restrito ao administrador.</p>;

  async function updateStatus(id, newStatus) {
    setMessage(''); setError('');
    const { error } = await supabase.from('alertas').update({ status: newStatus }).eq('id', id);
    if (error) setError(error.message);
    else {
      setMessage('Status atualizado.');
      load();
    }
  }

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h1>Alertas</h1>
          <p>Perdas registradas antes da vida útil prevista do EPI.</p>
        </div>
      </div>

      <div className="tabs">
        <button className={status === 'aberto' ? 'active' : ''} onClick={() => setStatus('aberto')}>Abertos</button>
        <button className={status === 'tratado' ? 'active' : ''} onClick={() => setStatus('tratado')}>Tratados</button>
        <button className={status === 'cancelado' ? 'active' : ''} onClick={() => setStatus('cancelado')}>Cancelados</button>
      </div>

      {message && <div className="alert success">{message}</div>}
      {error && <div className="alert error">{error}</div>}

      <div className="alert-grid">
        {alertas.map(a => (
          <div className="card alert-card" key={a.id}>
            <div className="alert-card-head">
              <div>
                <strong>{a.colaboradores?.nome}</strong>
                <span>Matrícula {a.colaboradores?.matricula}</span>
              </div>
              <span className="badge danger">{a.status}</span>
            </div>

            <div className="alert-details">
              <p><b>EPI:</b> {a.epis?.descricao} {a.epis?.tamanho ? `- Tam. ${a.epis.tamanho}` : ''}</p>
              <p><b>CA:</b> {a.epis?.ca}</p>
              <p><b>Motivo:</b> {a.motivo}</p>
              <p><b>Última entrega:</b> {formatDateTime(a.ultima_entrega_data)}</p>
              <p><b>Nova entrega:</b> {formatDateTime(a.nova_entrega_data)}</p>
              <p><b>Vida útil prevista:</b> {a.vida_util_dias} dias</p>
              <p><b>Tempo real de uso:</b> {a.dias_reais_uso} dias</p>
            </div>

            <div className="button-row wrap">
              <button className="btn small" onClick={() => downloadAlertPng(a)}>Baixar PNG</button>
              {a.status !== 'tratado' && <button className="btn small ghost" onClick={() => updateStatus(a.id, 'tratado')}>Marcar tratado</button>}
              {a.status !== 'cancelado' && <button className="btn small ghost" onClick={() => updateStatus(a.id, 'cancelado')}>Cancelar</button>}
            </div>
          </div>
        ))}
      </div>

      {!alertas.length && <div className="card"><p className="muted">Nenhum alerta com esse status.</p></div>}
    </section>
  );
}
