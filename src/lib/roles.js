/**
 * Roles del equipo. Deben coincidir con firestore.rules (allí está la seguridad real;
 * aquí solo se decide qué menús y botones ve cada persona).
 */
export const ROLES = {
  dueno: {
    label: 'Dueño',
    tone: 'gold',
    description: 'Acceso total: equipo y roles, reportes y todo lo demás.',
  },
  admin: {
    label: 'Administrador',
    tone: 'purple',
    description: 'Catálogo, inventario, pedidos, reclamos, reseñas y reportes.',
  },
  vendedor: {
    label: 'Vendedor',
    tone: 'info',
    description: 'Ve los pedidos y cambia su estado (confirmar pago, enviar, entregar). Consulta el kardex.',
  },
  soporte: {
    label: 'Soporte',
    tone: 'warning',
    description: 'Atiende reclamos, modera reseñas y puede ver los pedidos.',
  },
};

export const ROLE_IDS = Object.keys(ROLES);

/** Permisos por rol. */
const PERMISSIONS = {
  'dashboard.view': ['dueno', 'admin', 'vendedor', 'soporte'],
  'orders.view': ['dueno', 'admin', 'vendedor', 'soporte'],
  'orders.manage': ['dueno', 'admin', 'vendedor'],
  'catalog.manage': ['dueno', 'admin'],
  'claims.manage': ['dueno', 'admin', 'soporte'],
  'staff.manage': ['dueno'],
  'seed.run': ['dueno', 'admin'],
  'reports.view': ['dueno', 'admin'],
  'inventory.view': ['dueno', 'admin', 'vendedor'],
  'inventory.manage': ['dueno', 'admin'],
  'reviews.manage': ['dueno', 'admin', 'soporte'],
};

/** Los documentos antiguos de /admins no tienen rol: se consideran dueños. */
export const normalizeRole = (role) => (ROLES[role] ? role : 'dueno');

export const can = (role, permission) => Boolean(role) && (PERMISSIONS[permission] ?? []).includes(role);

export const roleLabel = (role) => ROLES[role]?.label ?? role;
export const roleTone = (role) => ROLES[role]?.tone ?? 'muted';
