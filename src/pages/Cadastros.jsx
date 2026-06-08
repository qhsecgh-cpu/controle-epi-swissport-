import { useEffect, useState } from 'react';
import { formatDate, supabase, todayISO } from '../lib/supabase';

const emptyColab = { matricula: '', nome: '', funcao: '', area: '', turno: '', status: 'ativo' };
const emptyEpi = {
  codigo: '', descricao: '', ca: '', validade_ca: '', tamanho: '', fabricante: '',
  vida_util_dias: 0, estoque_min_sala_306: 0, estoque_min_almoxarifado: 0, ativo: true
};

export default function Cadastros({ profile }) {
  const [tab, setTab] = useState('epis');
  const [colaboradores, setColaboradores] = useState([]);
  const [epis, setEpis] = useState([]);
  const [colabForm, setColabForm] = useState(emptyColab);
  const [epiForm, setEpiForm] = useState(emptyEpi);
  const [editingColab, setEditingColab] = useState(null);
  const [editingEpi, setEditingEpi] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function load() {
    const [c, e] = await Promise.all([
      supabase.from('colaboradores').select('*').order('nome').limit(500),
      supabase.from('epis').select('*').order('descricao').limit(500)
    ]);
    setColaboradores(c.data || []);
    setEpis(e.data || []);
  }

  useEffect(() => { load(); }, []);

  if (profile.role !== 'admin') return <p>Acesso restrito ao administrador.</p>;

  function resetMessages() { setError(''); setMessage(''); }

  async function saveColab(e) {
    e.preventDefault();
    resetMessages();
    const payload = { ...colabForm };
    const res = editingColab
      ? await supabase.from('colaboradores').update(payload).eq('id', editingColab)
      : await supabase.from('colaboradores').insert(payload);

    if (res.error) setError(res.error.message);
    else {
      setMessage(editingColab ? 'Colaborador atualizado.' : 'Colaborador cadastrado.');
      setColabForm(emptyColab);
      setEditingColab(null);
      load();
    }
  }

  async function saveEpi(e) {
    e.preventDefault();
    resetMessages();
    const payload = {
      ...epiForm,
      validade_ca: epiForm.validade_ca || null,
      vida_util_dias: Number(epiForm.vida_util_dias || 0),
      estoque_min_sala_306: Number(epiForm.estoque_min_sala_306 || 0),
      estoque_min_almoxarifado: Number(epiForm.estoque_min_almoxarifado || 0)
    };
    const res = editingEpi
      ? await supabase.from('epis').update(payload).eq('id', editingEpi)
      : await supabase.from('epis').insert(payload);

    if (res.error) setError(res.error.message);
    else {
      setMessage(editingEpi ? 'EPI atualizado.' : 'EPI cadastrado.');
      setEpiForm(emptyEpi);
      setEditingEpi(null);
      load();
    }
  }

  function editColab(c) {
    setTab('colaboradores');
    setEditingColab(c.id);
    setColabForm({ matricula: c.matricula, nome: c.nome, funcao: c.funcao || '', area: c.area || '', turno: c.turno || '', status: c.status });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function editEpi(epi) {
    setTab('epis');
    setEditingEpi(epi.id);
    setEpiForm({
      codigo: epi.codigo || '', descricao: epi.descricao || '', ca: epi.ca || '',
      validade_ca: epi.validade_ca || '', tamanho: epi.tamanho || '', fabricante: epi.fabricante || '',
      vida_util_dias: epi.vida_util_dias || 0,
      estoque_min_sala_306: epi.estoque_min_sala_306 || 0,
      estoque_min_almoxarifado: epi.estoque_min_almoxarifado || 0,
      ativo: epi.ativo
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h1>Cadastros</h1>
          <p>Cadastro fixo de CAs, EPIs e colaboradores.</p>
        </div>
      </div>

      <div className="tabs">
        <button className={tab === 'epis' ? 'active' : ''} onClick={() => setTab('epis')}>EPIs / CAs</button>
        <button className={tab === 'colaboradores' ? 'active' : ''} onClick={() => setTab('colaboradores')}>Colaboradores</button>
      </div>

      {message && <div className="alert success">{message}</div>}
      {error && <div className="alert error">{error}</div>}

      {tab === 'epis' ? (
        <>
          <div className="card">
            <h2>{editingEpi ? 'Editar EPI' : 'Novo EPI'}</h2>
            <form className="form-stack" onSubmit={saveEpi}>
              <div className="form-row three-cols">
                <label>Código interno<input value={epiForm.codigo} onChange={e => setEpiForm({ ...epiForm, codigo: e.target.value })} /></label>
                <label>Descrição<input value={epiForm.descricao} onChange={e => setEpiForm({ ...epiForm, descricao: e.target.value })} required /></label>
                <label>CA<input value={epiForm.ca} onChange={e => setEpiForm({ ...epiForm, ca: e.target.value })} required /></label>
              </div>
              <div className="form-row three-cols">
                <label>Validade CA<input type="date" min="2000-01-01" value={epiForm.validade_ca} onChange={e => setEpiForm({ ...epiForm, validade_ca: e.target.value })} /></label>
                <label>Tamanho<input value={epiForm.tamanho} onChange={e => setEpiForm({ ...epiForm, tamanho: e.target.value })} placeholder="P, M, G, 40, 41..." /></label>
                <label>Fabricante<input value={epiForm.fabricante} onChange={e => setEpiForm({ ...epiForm, fabricante: e.target.value })} /></label>
              </div>
              <div className="form-row three-cols">
                <label>Vida útil prevista em dias<input type="number" min="0" value={epiForm.vida_util_dias} onChange={e => setEpiForm({ ...epiForm, vida_util_dias: e.target.value })} /></label>
                <label>Estoque mínimo Sala 306<input type="number" min="0" value={epiForm.estoque_min_sala_306} onChange={e => setEpiForm({ ...epiForm, estoque_min_sala_306: e.target.value })} /></label>
                <label>Estoque mínimo Almoxarifado<input type="number" min="0" value={epiForm.estoque_min_almoxarifado} onChange={e => setEpiForm({ ...epiForm, estoque_min_almoxarifado: e.target.value })} /></label>
              </div>
              <label className="check-line"><input type="checkbox" checked={epiForm.ativo} onChange={e => setEpiForm({ ...epiForm, ativo: e.target.checked })} /> EPI ativo</label>
              <div className="button-row">
                <button className="btn">{editingEpi ? 'Salvar alterações' : 'Cadastrar EPI'}</button>
                {editingEpi && <button type="button" className="btn ghost" onClick={() => { setEditingEpi(null); setEpiForm(emptyEpi); }}>Cancelar edição</button>}
              </div>
            </form>
          </div>

          <div className="card">
            <h2>EPIs cadastrados</h2>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Descrição</th><th>CA</th><th>Tam.</th><th>Validade</th><th>Vida útil</th><th>Status</th><th></th></tr></thead>
                <tbody>
                  {epis.map(epi => (
                    <tr key={epi.id}>
                      <td>{epi.descricao}</td><td>{epi.ca}</td><td>{epi.tamanho || '-'}</td><td>{formatDate(epi.validade_ca)}</td><td>{epi.vida_util_dias} dias</td><td>{epi.ativo ? 'Ativo' : 'Inativo'}</td>
                      <td><button className="btn small ghost" onClick={() => editEpi(epi)}>Editar</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="card">
            <h2>{editingColab ? 'Editar colaborador' : 'Novo colaborador'}</h2>
            <form className="form-stack" onSubmit={saveColab}>
              <div className="form-row three-cols">
                <label>Matrícula<input value={colabForm.matricula} onChange={e => setColabForm({ ...colabForm, matricula: e.target.value })} required /></label>
                <label>Nome<input value={colabForm.nome} onChange={e => setColabForm({ ...colabForm, nome: e.target.value })} required /></label>
                <label>Função<input value={colabForm.funcao} onChange={e => setColabForm({ ...colabForm, funcao: e.target.value })} /></label>
              </div>
              <div className="form-row three-cols">
                <label>Área<input value={colabForm.area} onChange={e => setColabForm({ ...colabForm, area: e.target.value })} /></label>
                <label>Turno<input value={colabForm.turno} onChange={e => setColabForm({ ...colabForm, turno: e.target.value })} /></label>
                <label>Status<select value={colabForm.status} onChange={e => setColabForm({ ...colabForm, status: e.target.value })}><option value="ativo">Ativo</option><option value="inativo">Inativo</option></select></label>
              </div>
              <div className="button-row">
                <button className="btn">{editingColab ? 'Salvar alterações' : 'Cadastrar colaborador'}</button>
                {editingColab && <button type="button" className="btn ghost" onClick={() => { setEditingColab(null); setColabForm(emptyColab); }}>Cancelar edição</button>}
              </div>
            </form>
          </div>

          <div className="card">
            <h2>Colaboradores cadastrados</h2>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Matrícula</th><th>Nome</th><th>Função</th><th>Área</th><th>Status</th><th></th></tr></thead>
                <tbody>
                  {colaboradores.map(c => (
                    <tr key={c.id}>
                      <td>{c.matricula}</td><td>{c.nome}</td><td>{c.funcao || '-'}</td><td>{c.area || '-'}</td><td>{c.status}</td>
                      <td><button className="btn small ghost" onClick={() => editColab(c)}>Editar</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
