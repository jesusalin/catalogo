import {
  collection, doc, getDocs, limit, orderBy, query, runTransaction, serverTimestamp,
} from 'firebase/firestore';
import { auth, db } from '../firebaseConfig';

/*
 * Kardex (historial de inventario). Cada cambio de stock deja un movimiento inmutable en
 * stockMovements: quién lo hizo, cuándo, por qué, y el stock antes y después.
 * Las reglas no permiten editar ni borrar movimientos.
 */

export const MOVEMENT_TYPES = {
  entrada: { label: 'Entrada', tone: 'success', hint: 'Llegó mercadería' },
  salida: { label: 'Salida', tone: 'danger', hint: 'Merma, regalo, prenda dañada' },
  ajuste: { label: 'Ajuste', tone: 'info', hint: 'Corrección por conteo físico' },
  venta: { label: 'Venta', tone: 'gold', hint: 'Pedido confirmado' },
  cancelacion: { label: 'Devolución', tone: 'purple', hint: 'Pedido cancelado' },
  edicion: { label: 'Edición', tone: 'muted', hint: 'Cambio desde el formulario del producto' },
  alta: { label: 'Alta', tone: 'success', hint: 'Producto o talla nueva' },
};

export const movementLabel = (t) => MOVEMENT_TYPES[t]?.label ?? t;
export const movementTone = (t) => MOVEMENT_TYPES[t]?.tone ?? 'muted';

const who = () => ({ byUid: auth.currentUser?.uid ?? null, byEmail: auth.currentUser?.email ?? null });

/** Crea el documento de un movimiento (sin escribirlo). */
export const makeMovement = ({ productId, productName, size, before, after, type, reason = null, orderCode = null }) => ({
  productId,
  productName: (productName || '').slice(0, 120),
  size: String(size),
  type,
  delta: after - before,
  before,
  after,
  reason: reason ? String(reason).trim().slice(0, 200) : null,
  orderCode,
  ...who(),
  createdAt: serverTimestamp(),
});

/** Compara el stock antes/después y devuelve un movimiento por cada talla que cambió. */
export const diffMovements = ({ productId, productName, beforeStock = {}, afterStock = {}, type, reason, orderCode }) => {
  const sizes = new Set([...Object.keys(beforeStock || {}), ...Object.keys(afterStock || {})]);
  const out = [];
  sizes.forEach((size) => {
    const before = Number(beforeStock?.[size] ?? 0);
    const after = Number(afterStock?.[size] ?? 0);
    if (before !== after) {
      out.push(makeMovement({
        productId, productName, size, before, after,
        type: type ?? (before === 0 && !(size in (beforeStock || {})) ? 'alta' : 'edicion'),
        reason, orderCode,
      }));
    }
  });
  return out;
};

export const movementRef = () => doc(collection(db, 'stockMovements'));

/**
 * Movimiento manual desde el panel (dueño / administrador).
 * kind: 'entrada' suma, 'salida' resta, 'ajuste' deja la cantidad exacta indicada.
 */
export const registerMovement = async ({ productId, size, kind, qty, reason }) => {
  const n = Number(qty);
  if (!productId || !size) throw new Error('Elige el producto y la talla.');
  if (!MOVEMENT_TYPES[kind] || !['entrada', 'salida', 'ajuste'].includes(kind)) throw new Error('Tipo de movimiento no válido.');
  if (!Number.isInteger(n) || n < 0 || (kind !== 'ajuste' && n === 0)) throw new Error('Ingresa una cantidad válida.');
  if (!reason || reason.trim().length < 3) throw new Error('Escribe el motivo (por ejemplo: "Llegó pedido del proveedor").');

  // Importación diferida para evitar dependencia circular con catalog.js.
  const { invalidateCatalog, totalStock } = await import('./catalog');
  await runTransaction(db, async (tx) => {
    const ref = doc(db, 'products', productId);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('El producto ya no existe.');
    const p = snap.data();
    const stock = { ...(p.stock || {}) };
    const before = Number(stock[size] ?? 0);
    const after = kind === 'entrada' ? before + n : kind === 'salida' ? before - n : n;
    if (after < 0) throw new Error(`No puedes sacar ${n}: solo hay ${before} en talla ${size}.`);
    if (after === before) throw new Error('El stock quedaría igual; no hay nada que registrar.');
    stock[size] = after;
    tx.update(ref, { stock, totalStock: totalStock(stock), updatedAt: serverTimestamp() });
    tx.set(movementRef(), makeMovement({ productId, productName: p.name, size, before, after, type: kind, reason }));
  });
  invalidateCatalog();
};

export const listMovements = async (max = 2000) => {
  const snap = await getDocs(query(collection(db, 'stockMovements'), orderBy('createdAt', 'desc'), limit(max)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
};
