import { useEffect, useMemo, useState } from 'react';
import { ArrowRightLeft, PackagePlus, SlidersHorizontal } from 'lucide-react';
import { LOCAIS, formatDate, supabase } from '../lib/supabase';

export default function Estoque({ profile }) {
  const [epis, setEpis] = useState([]);
  const [saldos, setSaldos] = useState([]);
  const [movs, setMovs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [forms, setForms] = useState({
    entrada: { epi_id: '', quantidade: 1, observacao: '' },
    transferencia: { epi_id: '', quantidade: 1, observacao: '' },
    ajuste: { epi_id: '', local: 'ALMOXARIFADO', quantidade_final: 0, observacao: '' }
  });

  async function load() {
    setLoading(true);
    const requests = [
      supabase.from('epis').select('*').eq('ativo', true).order('descricao'),
      supabase.from('saldos').select('*, epis(*)').order('local')
    ];
    if (profile.role === 'admin') {
      requests.push(supabase.from('movimentacoes_estoque').select('*, epis(descricao, ca, tamanho), colaboradores(nome, matricula), profiles(email)').order('created_at', { ascending: false }).limit(20));
    }
    const [episRes, saldosRes, movsRes] = await Promise.all(requests);
    setEpis(episRes.data || []);
    setSaldos(saldosRes.data || []);
    setMovs(movsRes?.data || []);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  const saldoRows = useMemo(() => {
    let rows = saldos;
    if (profile.role !== 'admin') rows = rows.filter(s => s.local === 'ALMOXARIFADO');
    return rows.map(s => {
      const min = s.local === 'SALA_306' ? s.epis?.estoque_min_sala_306 : s.epis?.estoque_min_almoxarifado;
      return { ...s, min, critico: s.quantidade <= (min || 0) };
    }).sort((a, b) => (a.epis?.descricao || '').localeCompare(b.epis?.descricao || ''));
  }, [saldos, profile.role]);

  function updateForm(name, field, value) {
    setForms(prev => ({ ...prev, [name]: { ...prev[name], [field]: value } }));
  }

  async function callRpc(name, payload, successMsg) {
    setLoading(true);
    setError('');
    setMessage('');
    const { error } = await supabase.rpc(name, payload);
    if (error) setError(error.message);
    else {
      setMessage(successMsg);
      await load();
    }
    setLoading(false);
  }

  async function registrarEntrada(e) {
    e.preventDefault();
    const f = forms.entrada;
    await callRpc('entrada_epi', {
      p_epi_id: f.epi_id,
      p_quantidade: Number(f.quantidade),
      p_observacao: f.observacao || null
    }, 'Entrada de fornecedor registrada.');
  }

  async function transferir(e) {
    e.preventDefault();
    const f = forms.transferencia;
    await callRpc('transferir_epi', {
      p_epi_id: f.epi_id,
      p_quantidade: Number(f.quantidade),
      p_observacao: f.observacao || null
    }, 'Transferência para o Almoxarifado registrada.');
  }

  async function ajustar(e) {
    e.preventDefault();
    const f = forms.ajuste;
    await callRpc('ajustar_estoque', {
      p_epi_id: f.epi_id,
      p_local: f.local,
      p_quantidade_final: Number(f.quantidade_final),
      p_observacao: f.observacao || null
    }, 'Estoque ajustado.');
  }

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h1>Estoque</h1>
          <p>Controle de saldo por local: Sala 306 e Almoxarifado.</p>
        </div>
        <button className="btn ghost" onClick={load}>Atualizar</button>
      </div>

      {message && <div className="alert success">{message}</div>}
      {error && <div className="alert error">{error}</div>}

      {profile.role === 'admin' && (
        <div className="grid three">
          <StockForm title="Entrada fornecedor" icon={PackagePlus} onSubmit={registrarEntrada}>
            <EpiSelect value={forms.entrada.epi_id} onChange={v => updateForm('entrada', 'epi_id', v)} epis={epis} />
            <label>Quantidade<input type="number" min="1" value={forms.entrada.quantidade} onChange={e => updateForm('entrada', 'quantidade', e.target.value)} required /></label>
            <label>Observação<textarea rows="2" value={forms.entrada.observacao} onChange={e => updateForm('entrada', 'observacao', e.target.value)} /></label>
            <button className="btn full" disabled={loading}>Lançar entrada</button>
          </StockForm>

          <StockForm title="Transferência para Almox." icon={ArrowRightLeft} onSubmit={transferir}>
            <EpiSelect value={forms.transferencia.epi_id} onChange={v => updateForm('transferencia', 'epi_id', v)} epis={epis} />
            <label>Quantidade<input type="number" min="1" value={forms.transferencia.quantidade} onChange={e => updateForm('transferencia', 'quantidade', e.target.value)} required /></label>
            <label>Observação<textarea rows="2" value={forms.transferencia.observacao} onChange={e => updateForm('transferencia', 'observacao', e.target.value)} /></label>
            <button className="btn full" disabled={loading}>Transferir</button>
          </StockForm>

          <StockForm title="Ajuste manual" icon={SlidersHorizontal} onSubmit={ajustar}>
            <EpiSelect value={forms.ajuste.epi_id} onChange={v => updateForm('ajuste', 'epi_id', v)} epis={epis} />
            <label>Local
              <select value={forms.ajuste.local} onChange={e => updateForm('ajuste', 'local', e.target.value)}>
                <option value="SALA_306">Sala 306</option>
                <option value="ALMOXARIFADO">Almoxarifado</option>
              </select>
            </label>
            <label>Quantidade final<input type="number" min="0" value={forms.ajuste.quantidade_final} onChange={e => updateForm('ajuste', 'quantidade_final', e.target.value)} required /></label>
            <label>Observação<textarea rows="2" value={forms.ajuste.observacao} onChange={e => updateForm('ajuste', 'observacao', e.target.value)} /></label>
            <button className="btn full" disabled={loading}>Ajustar</button>
          </StockForm>
        </div>
      )}

      <div className="card">
        <h2>Saldos atuais</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Local</th><th>EPI</th><th>CA</th><th>Tam.</th><th>Validade CA</th><th>Saldo</th><th>Mínimo</th><th>Status</th></tr></thead>
            <tbody>
              {saldoRows.map(row => (
                <tr key={row.id} className={row.critico ? 'row-danger' : ''}>
                  <td>{LOCAIS[row.local]}</td>
                  <td>{row.epis?.descricao}</td>
                  <td>{row.epis?.ca}</td>
                  <td>{row.epis?.tamanho || '-'}</td>
                  <td>{formatDate(row.epis?.validade_ca)}</td>
                  <td><strong>{row.quantidade}</strong></td>
                  <td>{row.min || 0}</td>
                  <td>{row.critico ? 'Crítico' : 'OK'}</td>
                </tr>
              ))}
              {!saldoRows.length && <tr><td colSpan="8">Nenhum saldo registrado.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {profile.role === 'admin' && (
        <div className="card">
          <h2>Últimas movimentações</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Data</th><th>Tipo</th><th>EPI</th><th>Qtd.</th><th>Origem</th><th>Destino</th><th>Observação</th></tr></thead>
              <tbody>
                {movs.map(m => (
                  <tr key={m.id}>
                    <td>{new Date(m.created_at).toLocaleString('pt-BR')}</td>
                    <td>{m.tipo}</td>
                    <td>{m.epis?.descricao} · CA {m.epis?.ca}</td>
                    <td>{m.quantidade}</td>
                    <td>{m.local_origem ? LOCAIS[m.local_origem] : '-'}</td>
                    <td>{m.local_destino ? LOCAIS[m.local_destino] : '-'}</td>
                    <td>{m.observacao || '-'}</td>
                  </tr>
                ))}
                {!movs.length && <tr><td colSpan="7">Nenhuma movimentação registrada.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

function StockForm({ title, icon: Icon, onSubmit, children }) {
  return (
    <form className="card form-stack" onSubmit={onSubmit}>
      <h2 className="inline-title"><Icon size={20} />{title}</h2>
      {children}
    </form>
  );
}

function EpiSelect({ epis, value, onChange }) {
  return (
    <label>
      EPI
      <select value={value} onChange={e => onChange(e.target.value)} required>
        <option value="">Selecione...</option>
        {epis.map(epi => (
          <option key={epi.id} value={epi.id}>{epi.descricao} · CA {epi.ca} {epi.tamanho ? `· Tam. ${epi.tamanho}` : ''}</option>
        ))}
      </select>
    </label>
  );
}
