import { useMemo } from 'react';
import { AlertTriangle, Boxes, ClipboardList, LayoutDashboard, LogOut, PackagePlus, ShieldCheck, Users } from 'lucide-react';
import { supabase } from '../lib/supabase';

export default function Layout({ children, page, setPage, profile }) {
  const navItems = useMemo(() => {
    const items = [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'entregador'] },
      { id: 'entrega', label: 'Entregar EPI', icon: ClipboardList, roles: ['admin', 'entregador'] },
      { id: 'estoque', label: 'Estoque', icon: Boxes, roles: ['admin', 'entregador'] },
      { id: 'cadastros', label: 'Cadastros', icon: PackagePlus, roles: ['admin'] },
      { id: 'alertas', label: 'Alertas', icon: AlertTriangle, roles: ['admin'] },
      { id: 'usuarios', label: 'Usuários', icon: Users, roles: ['admin'] }
    ];
    return items.filter(item => item.roles.includes(profile.role));
  }, [profile.role]);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon"><ShieldCheck size={22} /></div>
          <div>
            <strong>Controle de EPI</strong>
            <span>Swissport CGH</span>
          </div>
        </div>

        <nav className="nav-list">
          {navItems.map(item => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`nav-item ${page === item.id ? 'active' : ''}`}
                onClick={() => setPage(item.id)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="user-box">
            <strong>{profile.nome || profile.email}</strong>
            <span>{profile.role === 'admin' ? 'Administrador' : 'Entregador'}</span>
          </div>
          <button className="nav-item" onClick={() => supabase.auth.signOut()}>
            <LogOut size={18} />
            <span>Sair</span>
          </button>
        </div>
      </aside>

      <main className="main-content">
        {children}
      </main>

      <nav className="mobile-nav">
        {navItems.slice(0, 5).map(item => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              className={page === item.id ? 'active' : ''}
              onClick={() => setPage(item.id)}
              title={item.label}
            >
              <Icon size={20} />
              <span>{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
