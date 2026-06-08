import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowRightLeft, ClipboardList, Package, PackageCheck } from 'lucide-react';
import { formatDate, supabase } from '../lib/supabase';

function StatCard({ label, value, icon: Icon, tone = '' }) {
  return (
    <div className={`stat-card ${tone}`}>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
      <Icon size={26} />
    </div>
  );
}

export default function Dashboard({ profile, setPage }) {
  const [saldos, setSaldos] = useState([]);
  const [entregas, setEntregas] = useState([]);
  const [alertas, setAlertas] = useState([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const since15 = new Date();
    since15.setDate(since15.getDate() - 15);

    const [saldosRes, entregasRes, alertasRes] = await Promise.all([
      supabase.from('saldos').select('*, epis(*)').order('local'),
      supabase.from('entregas').select('*, epis(descricao, ca, tamanho), colaboradores(nome, matricula)').gte('created_at', since15.toISOString()).order('created_at', { ascending: false }),
      profile.role === 'admin'
        ? supabase.from('alertas').select('*, epis(descricao, ca, tamanho), colaboradores(nome, matricula)').eq('status', 'aberto').order('created_at', { ascending: false }).limit(5)
        : Promise.resolve({ data: [] })
    ]);

    setSaldos(saldosRes.data || []);
    setEntregas(entregasRes.data || []);
    setAlertas(alertasRes.data || []);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  const stats = useMemo(() => {
    const sala306 = saldos.filter(s => s.local === 'SALA_306').reduce((acc, item) => acc + item.quantidade, 0);
    const almox = saldos.filter(s => s.local === 'ALMOXARIFADO').reduce((acc, item) => acc + item.quantidade, 0);
    const criticos = saldos.filter(s => {
      if (!s.epis) return false;
      const min = s.local === 'SALA_306' ? s.epis.estoque_min_sala_306 : s.epis.estoque_min_almoxarifado;
      return s.quantidade <= min;
    }).length;
    return { sala306, almox, criticos, entregas15: entregas.length };
  }, [saldos, entregas]);

  function topEpis(days) {
    const since = new Date();
    since.setDate(since.getDate() - days);
    const map = new Map();
    entregas
      .filter(e => new Date(e.created_at) >= since)
      .forEach(e => {
        const key = e.epi_id;
        const label = `${e.epis?.descricao || 'EPI'} ${e.epis?.tamanho ? `- Tam. ${e.epis.tamanho}` : ''}`;
        const current = map.get(key) || { label, total: 0, ca: e.epis?.ca };
        current.total += e.quantidade;
        map.set(key, current);
      });
    return [...map.values()].sort((a, b) => b.total - a.total).slice(0, 5);
  }

  const vencidos = saldos.filter(s => s.epis?.validade_ca && new Date(s.epis.validade_ca) < new Date());

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>Visão geral do estoque e das entregas recentes.</p>
        </div>
        <button className="btn ghost" onClick={load}>Atualizar</button>
      </div>

      <div className="stats-grid">
        <StatCard label="Sala 306" value={loading ? '...' : stats.sala306} icon={Package} />
        <StatCard label="Almoxarifado" value={loading ? '...' : stats.almox} icon={PackageCheck} />
        <StatCard label="Entregas 15 dias" value={loading ? '...' : stats.entregas15} icon={ClipboardList} />
        <StatCard label="Estoque crítico" value={loading ? '...' : stats.criticos} icon={AlertTriangle} tone={stats.criticos > 0 ? 'danger' : ''} />
      </div>

      <div className="grid two">
        <div className="card">
          <div className="card-title">
            <h2>Mais entregues - 7 dias</h2>
          </div>
          <TopList rows={topEpis(7)} empty="Nenhuma entrega nos últimos 7 dias." />
        </div>
        <div className="card">
          <div className="card-title">
            <h2>Mais entregues - 15 dias</h2>
          </div>
          <TopList rows={topEpis(15)} empty="Nenhuma entrega nos últimos 15 dias." />
        </div>
      </div>

      <div className="grid two">
        <div className="card">
          <div className="card-title">
            <h2>Atalhos</h2>
          </div>
          <div className="actions-list">
            <button className="action-row" onClick={() => setPage('entrega')}>
              <ClipboardList size={18} /> Registrar entrega de EPI
            </button>
            <button className="action-row" onClick={() => setPage('estoque')}>
              <ArrowRightLeft size={18} /> Ver estoque / transferências
            </button>
            {profile.role === 'admin' && (
              <button className="action-row" onClick={() => setPage('alertas')}>
                <AlertTriangle size={18} /> Ver alertas de perda
              </button>
            )}
          </div>
        </div>

        {profile.role === 'admin' && (
          <div className="card">
            <div className="card-title">
              <h2>Alertas abertos</h2>
            </div>
            {alertas.length === 0 ? <p className="muted">Nenhum alerta aberto.</p> : (
              <div className="mini-list">
                {alertas.map(a => (
                  <div key={a.id} className="mini-item danger-left">
                    <strong>{a.colaboradores?.nome}</strong>
                    <span>{a.epis?.descricao} - CA {a.epis?.ca}</span>
                    <small>{a.dias_reais_uso} dias de uso / previsto {a.vida_util_dias} dias</small>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {profile.role === 'admin' && vencidos.length > 0 && (
        <div className="card danger-card">
          <h2>CAs vencidos</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>EPI</th><th>CA</th><th>Validade</th><th>Local</th><th>Saldo</th></tr></thead>
              <tbody>
                {vencidos.map(v => (
                  <tr key={v.id}>
                    <td>{v.epis?.descricao}</td>
                    <td>{v.epis?.ca}</td>
                    <td>{formatDate(v.epis?.validade_ca)}</td>
                    <td>{v.local === 'SALA_306' ? 'Sala 306' : 'Almoxarifado'}</td>
                    <td>{v.quantidade}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

function TopList({ rows, empty }) {
  if (!rows.length) return <p className="muted">{empty}</p>;
  return (
    <div className="top-list">
      {rows.map((row, index) => (
        <div className="top-row" key={row.label + row.ca}>
          <div className="rank">{index + 1}</div>
          <div>
            <strong>{row.label}</strong>
            <span>CA {row.ca || '-'}</span>
          </div>
          <b>{row.total}</b>
        </div>
      ))}
    </div>
  );
}
