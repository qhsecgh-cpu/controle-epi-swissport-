import { useEffect, useMemo, useState } from 'react';
import { Search, UserCheck } from 'lucide-react';
import { MOTIVOS_ENTREGA, formatDateTime, supabase } from '../lib/supabase';
import { downloadAlertPng } from '../lib/png';

export default function Entrega() {
  const [colaboradores, setColaboradores] = useState([]);
  const [epis, setEpis] = useState([]);
  const [saldos, setSaldos] = useState([]);
  const [query, setQuery] = useState('');
  const [selectedColab, setSelectedColab] = useState(null);
  const [selectedEpi, setSelectedEpi] = useState('');
  const [quantidade, setQuantidade] = useState(1);
  const [motivo, setMotivo] = useState('Desgaste');
  const [observacao, setObservacao] = useState('');
  const [historico, setHistorico] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [alertaGerado, setAlertaGerado] = useState(null);

  async function loadBase() {
    const [episRes, saldosRes] = await Promise.all([
      supabase.from('epis').select('*').eq('ativo', true).order('descricao'),
      supabase.from('saldos').select('*, epis(*)').eq('local', 'ALMOXARIFADO').order('quantidade', { ascending: false })
    ]);
    setEpis(episRes.data || []);
    setSaldos(saldosRes.data || []);
  }

  useEffect(() => { loadBase(); }, []);

  async function buscarColaborador(e) {
    e?.preventDefault();
    setError('');
    setMessage('');
    setSelectedColab(null);
    setHistorico([]);

    if (!query.trim()) return;

    const { data, error } = await supabase
      .from('colaboradores')
      .select('*')
      .or(`matricula.ilike.%${query.trim()}%,nome.ilike.%${query.trim()}%`)
      .eq('status', 'ativo')
      .limit(10);

    if (error) {
      setError(error.message);
      return;
    }
    setColaboradores(data || []);
    if ((data || []).length === 1) selecionarColaborador(data[0]);
  }

  async function selecionarColaborador(colab) {
    setSelectedColab(colab);
    setColaboradores([]);
    setMessage('');
    setError('');
    const { data } = await supabase
      .from('entregas')
      .select('*, epis(descricao, ca, tamanho, vida_util_dias)')
      .eq('colaborador_id', colab.id)
      .order('created_at', { ascending: false })
      .limit(10);
    setHistorico(data || []);
  }

  const episComSaldo = useMemo(() => {
    const saldoMap = new Map(saldos.map(s => [s.epi_id, s.quantidade]));
    return epis.map(epi => ({ ...epi, saldoAlmox: saldoMap.get(epi.id) || 0 }));
  }, [epis, saldos]);

  const epiSelecionado = episComSaldo.find(e => e.id === selectedEpi);

  async function registrar(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');
    setAlertaGerado(null);

    if (!selectedColab) {
      setError('Selecione um colaborador antes de registrar a entrega.');
      setLoading(false);
      return;
    }
    if (!selectedEpi) {
      setError('Selecione um EPI.');
      setLoading(false);
      return;
    }

    const { data, error } = await supabase.rpc('registrar_entrega', {
      p_colaborador_id: selectedColab.id,
      p_epi_id: selectedEpi,
      p_quantidade: Number(quantidade),
      p_motivo: motivo,
      p_observacao: observacao || null
    });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    setMessage('Entrega registrada com sucesso.');
    if (data?.alerta_gerado) setAlertaGerado(data.alerta);
    setSelectedEpi('');
    setQuantidade(1);
    setObservacao('');
    await Promise.all([loadBase(), selecionarColaborador(selectedColab)]);
    setLoading(false);
  }

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h1>Entregar EPI</h1>
          <p>Registre a saída do Almoxarifado para o colaborador.</p>
        </div>
      </div>

      <div className="grid two delivery-grid">
        <div className="card">
          <h2>1. Pesquisar colaborador</h2>
          <form className="search-row" onSubmit={buscarColaborador}>
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Digite matrícula ou nome" />
            <button className="btn"><Search size={18} />Buscar</button>
          </form>

          {colaboradores.length > 0 && (
            <div className="search-results">
              {colaboradores.map(colab => (
                <button key={colab.id} onClick={() => selecionarColaborador(colab)}>
                  <strong>{colab.nome}</strong>
                  <span>Matrícula {colab.matricula} · {colab.area || 'Sem área'}</span>
                </button>
              ))}
            </div>
          )}

          {selectedColab && (
            <div className="selected-box">
              <UserCheck size={20} />
              <div>
                <strong>{selectedColab.nome}</strong>
                <span>Matrícula {selectedColab.matricula} · {selectedColab.funcao || '-'} · {selectedColab.area || '-'}</span>
              </div>
            </div>
          )}
        </div>

        <div className="card">
          <h2>2. Registrar entrega</h2>
          <form className="form-stack" onSubmit={registrar}>
            <label>
              EPI / CA / Tamanho
              <select value={selectedEpi} onChange={e => setSelectedEpi(e.target.value)} required>
                <option value="">Selecione...</option>
                {episComSaldo.map(epi => (
                  <option key={epi.id} value={epi.id} disabled={epi.saldoAlmox <= 0}>
                    {epi.descricao} · CA {epi.ca} {epi.tamanho ? `· Tam. ${epi.tamanho}` : ''} · Saldo: {epi.saldoAlmox}
                  </option>
                ))}
              </select>
            </label>

            {epiSelecionado && (
              <div className="info-strip">
                Vida útil: <strong>{epiSelecionado.vida_util_dias || 0} dias</strong> · Saldo Almoxarifado: <strong>{epiSelecionado.saldoAlmox}</strong>
              </div>
            )}

            <div className="form-row">
              <label>
                Quantidade
                <input type="number" min="1" value={quantidade} onChange={e => setQuantidade(e.target.value)} required />
              </label>
              <label>
                Motivo
                <select value={motivo} onChange={e => setMotivo(e.target.value)} required>
                  {MOTIVOS_ENTREGA.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </label>
            </div>

            <label>
              Observação
              <textarea value={observacao} onChange={e => setObservacao(e.target.value)} placeholder="Opcional" rows="3" />
            </label>

            {error && <div className="alert error">{error}</div>}
            {message && <div className="alert success">{message}</div>}

            {alertaGerado && (
              <div className="alert warning">
                <strong>Alerta gerado:</strong> o colaborador retirou este EPI antes da vida útil prevista e o motivo foi perda.
                <button type="button" className="btn small" onClick={() => downloadAlertPng(alertaGerado)}>Baixar PNG do alerta</button>
              </div>
            )}

            <button className="btn full" disabled={loading}>{loading ? 'Registrando...' : 'Confirmar entrega'}</button>
          </form>
        </div>
      </div>

      <div className="card">
        <h2>Histórico recente do colaborador</h2>
        {!selectedColab ? <p className="muted">Selecione um colaborador para visualizar o histórico.</p> : historico.length === 0 ? <p className="muted">Nenhuma entrega registrada para este colaborador.</p> : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Data</th><th>EPI</th><th>CA</th><th>Tam.</th><th>Qtd.</th><th>Motivo</th><th>Alerta</th></tr>
              </thead>
              <tbody>
                {historico.map(h => (
                  <tr key={h.id}>
                    <td>{formatDateTime(h.created_at)}</td>
                    <td>{h.epis?.descricao}</td>
                    <td>{h.epis?.ca}</td>
                    <td>{h.epis?.tamanho || '-'}</td>
                    <td>{h.quantidade}</td>
                    <td>{h.motivo}</td>
                    <td>{h.alerta_gerado ? 'Sim' : 'Não'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
