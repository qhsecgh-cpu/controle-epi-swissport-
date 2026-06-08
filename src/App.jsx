import { useEffect, useMemo, useState } from 'react';
import { supabase } from './lib/supabase';
import Loading from './components/Loading';
import Login from './pages/Login';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Entrega from './pages/Entrega';
import Estoque from './pages/Estoque';
import Cadastros from './pages/Cadastros';
import Usuarios from './pages/Usuarios';
import Alertas from './pages/Alertas';

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [page, setPage] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState('');

  async function loadProfile(userId) {
    setProfileError('');
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) {
      setProfile(null);
      setProfileError('Não foi possível carregar seu perfil. Verifique se o banco foi configurado corretamente.');
      return;
    }

    setProfile(data);
    if (!data.ativo) setProfileError('Seu acesso existe, mas ainda está aguardando liberação do administrador.');
  }

  useEffect(() => {
    let mounted = true;
    async function init() {
      const { data } = await supabase.auth.getSession();
      if (!mounted) return;
      setSession(data.session);
      if (data.session?.user) await loadProfile(data.session.user.id);
      setLoading(false);
    }
    init();

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, newSession) => {
      setSession(newSession);
      if (newSession?.user) {
        await loadProfile(newSession.user.id);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const canUse = useMemo(() => Boolean(session && profile?.ativo), [session, profile]);

  if (loading) return <Loading />;

  if (!session) return <Login />;

  if (!canUse) {
    return (
      <div className="access-pending">
        <div className="card narrow">
          <h1>Controle de EPI</h1>
          <p className="muted">{profileError || 'Aguardando liberação.'}</p>
          <p className="small">E-mail conectado: {session.user.email}</p>
          <button className="btn" onClick={() => supabase.auth.signOut()}>Sair</button>
        </div>
      </div>
    );
  }

  const pages = {
    dashboard: <Dashboard profile={profile} setPage={setPage} />,
    entrega: <Entrega profile={profile} />,
    estoque: <Estoque profile={profile} />,
    cadastros: <Cadastros profile={profile} />,
    usuarios: <Usuarios profile={profile} />,
    alertas: <Alertas profile={profile} />
  };

  return (
    <Layout page={page} setPage={setPage} profile={profile}>
      {pages[page] || pages.dashboard}
    </Layout>
  );
}
