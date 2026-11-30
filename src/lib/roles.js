/**
 * Roles del equipo. Deben coincidir con firestore.rules (allí está la seguridad real;
 * aquí solo se decide qué menús y botones ve cada persona).
 */
export const ROLES = {
  dueno: {
    label: 'Dueño',
    tone: 'gold',
    description: 'Acceso total. Gestiona el equipo y sus roles.',
  },
  admin: {
    label: 'Administrador',
    tone: 'purple',
    description: 'Catálogo (productos, categorías, tallas), pedidos y reclamos.',
  },
  vendedor: {
    label: 'Vendedor',
    tone: 'info',
    description: 'Ve los pedidos y cambia su estado (confirmar pago, enviar, entregar).',
  },
  soporte: {
    label: 'Soporte',
    tone: 'warning',
    description: 'Atiende los reclamos de los clientes y puede ver los pedidos.',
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
};

/** Los documentos antiguos de /admins no tienen rol: se consideran dueños. */
export const normalizeRole = (role) => (ROLES[role] ? role : 'dueno');

export const can = (role, permission) => Boolean(role) && (PERMISSIONS[permission] ?? []).includes(role);

export const roleLabel = (role) => ROLES[role]?.label ?? role;
export const roleTone = (role) => ROLES[role]?.tone ?? 'muted';
