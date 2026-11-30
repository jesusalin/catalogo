import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Database, FolderTree, LayoutDashboard, LifeBuoy, LogOut, Menu, Receipt, Ruler, Shield, Shirt, Store,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { logout } from '../services/auth';
import { STORE } from '../config/store';
import { initials } from '../lib/format';
import { roleLabel, roleTone } from '../lib/roles';

const MENU = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true, perm: 'dashboard.view' },
  { group: 'Ventas' },
  { to: '/admin/pedidos', label: 'Pedidos', icon: Receipt, perm: 'orders.view' },
  { to: '/admin/reclamos', label: 'Reclamos', icon: LifeBuoy, perm: 'claims.manage' },
  { group: 'Catálogo' },
  { to: '/admin/productos', label: 'Productos', icon: Shirt, perm: 'catalog.manage' },
  { to: '/admin/categorias', label: 'Categorías', icon: FolderTree, perm: 'catalog.manage' },
  { to: '/admin/tallas', label: 'Tallas', icon: Ruler, perm: 'catalog.manage' },
  { group: 'Sistema' },
  { to: '/admin/administradores', label: 'Equipo y roles', icon: Shield, perm: 'staff.manage' },
  { to: '/admin/datos', label: 'Datos de ejemplo', icon: Database, perm: 'seed.run' },
];

/** Quita las opciones sin permiso y los títulos de grupo que queden vacíos. */
const visibleMenu = (can) => {
  const items = MENU.filter((m) => m.group || can(m.perm));
  return items.filter((m, i) => !m.group || (items[i + 1] && !items[i + 1].group));
};

export default function AdminLayout() {
  const { user, profile, role, can } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const name = profile?.name || user?.email || 'Admin';

  const doLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="admin">
      <aside className={`admin-side ${open ? 'open' : ''}`}>
        <Link to="/admin" className="admin-brand">
          <span className="brand-mark">{STORE.shortName}</span>
          <small>Administración</small>
        </Link>
        <nav onClick={() => setOpen(false)}>
          {visibleMenu(can).map((m) => (m.group
            ? <div key={m.group} className="admin-group">{m.group}</div>
            : (
              <NavLink key={m.to} to={m.to} end={m.end} className={({ isActive }) => `admin-link ${isActive ? 'active' : ''}`}>
                <m.icon size={18} /> {m.label}
              </NavLink>
            )))}
          <div className="admin-group">Tienda</div>
          <Link to="/" className="admin-link"><Store size={18} /> Ver tienda</Link>
        </nav>
      </aside>
      {open && <div className="backdrop" onClick={() => setOpen(false)} aria-hidden="true" />}
      <div className="admin-main">
        <header className="admin-top">
          <button type="button" className="icon-btn only-mobile" onClick={() => setOpen(true)} aria-label="Menú"><Menu /></button>
          <span className="muted small hide-mobile">{new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          <div className="admin-user">
            <span className="avatar">{initials(name)}</span>
            <span className="hide-mobile">{name}</span>
            <span className={`status status-${roleTone(role)}`}>{roleLabel(role)}</span>
            <button type="button" className="icon-btn" onClick={doLogout} aria-label="Cerrar sesión" title="Cerrar sesión"><LogOut size={18} /></button>
          </div>
        </header>
        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
