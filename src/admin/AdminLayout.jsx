import { useState } from 'react';
import { useStaffAlerts } from '../hooks/useStaffAlerts';
import { useToast } from '../context/ToastContext';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3, Bell, BellOff, ClipboardList, Database, Star, FolderTree, LayoutDashboard, LifeBuoy, LogOut, Menu, Receipt, Ruler, Shield, Shirt,
  Store,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { logout } from '../services/auth';
import { STORE } from '../config/store';
import { initials } from '../lib/format';
import { roleLabel, roleTone } from '../lib/roles';

const MENU = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true, perm: 'dashboard.view' },
  { group: 'Ventas' },
  { to: '/admin/pedidos', label: 'Pedidos', icon: Receipt, perm: 'orders.view', badge: 'orders' },
  { to: '/admin/reclamos', label: 'Reclamos', icon: LifeBuoy, perm: 'claims.manage', badge: 'claims' },
  { to: '/admin/resenas', label: 'Reseñas', icon: Star, perm: 'reviews.manage' },
  { to: '/admin/reportes', label: 'Reportes', icon: BarChart3, perm: 'reports.view' },
  { group: 'Catálogo' },
  { to: '/admin/productos', label: 'Productos', icon: Shirt, perm: 'catalog.manage' },
  { to: '/admin/categorias', label: 'Categorías', icon: FolderTree, perm: 'catalog.manage' },
  { to: '/admin/tallas', label: 'Tallas', icon: Ruler, perm: 'catalog.manage' },
  { to: '/admin/inventario', label: 'Inventario (kardex)', icon: ClipboardList, perm: 'inventory.view' },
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
  const toast = useToast();
  const alerts = useStaffAlerts(can);
  const toggleAlerts = async () => {
    if (alerts.enabled) { alerts.disable(); toast.success('Avisos del navegador desactivados.'); return; }
    const ok = await alerts.enable();
    if (ok) toast.success('Listo: te avisaremos de pedidos y reclamos nuevos mientras el panel esté abierto.');
    else toast.error('El navegador bloqueó las notificaciones. Actívalas en el candado de la barra de direcciones.');
  };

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
                {m.badge && alerts.counts[m.badge] > 0 && <span className="nav-badge">{alerts.counts[m.badge]}</span>}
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
            {alerts.supported && (
              <button type="button" className="icon-btn" onClick={toggleAlerts} aria-label={alerts.enabled ? 'Desactivar avisos' : 'Activar avisos'} title={alerts.enabled ? 'Avisos activados' : 'Activar avisos del navegador'}>
                {alerts.enabled ? <Bell size={18} /> : <BellOff size={18} />}
              </button>
            )}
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
