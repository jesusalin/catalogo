import {
  collection, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, updateDoc,
} from 'firebase/firestore';
import { db } from '../firebaseConfig';

/*
 * Reclamos de pedidos. Un reclamo por pedido: el id del documento es el código del pedido.
 * Las reglas (firestore.rules → /claims) validan que el pedido exista y ya esté confirmado,
 * enviado o entregado, y que los datos del cliente sean los del pedido.
 */

export const CLAIM_TYPES = [
  { id: 'no_llego', label: 'Mi pedido aún no llega' },
  { id: 'llego_mal', label: 'Llegó dañado o con fallas' },
  { id: 'equivocado', label: 'Llegó un producto o talla equivocada' },
  { id: 'incompleto', label: 'Llegó incompleto' },
  { id: 'otro', label: 'Otro problema' },
];

export const CLAIM_STATUS = {
  abierto: { label: 'Abierto', tone: 'warning' },
  en_revision: { label: 'En revisión', tone: 'info' },
  resuelto: { label: 'Resuelto', tone: 'success' },
  rechazado: { label: 'Rechazado', tone: 'danger' },
};

/** Estados del pedido en los que el cliente puede reclamar. */
export const CLAIMABLE_ORDER_STATUSES = ['confirmado', 'enviado', 'entregado'];

export const claimTypeLabel = (id) => CLAIM_TYPES.find((t) => t.id === id)?.label ?? id;
export const claimStatusLabel = (s) => CLAIM_STATUS[s]?.label ?? s;
export const claimStatusTone = (s) => CLAIM_STATUS[s]?.tone ?? 'muted';

const withId = (snap) => ({ id: snap.id, ...snap.data() });

export const getClaim = async (code) => {
  const snap = await getDoc(doc(db, 'claims', code));
  return snap.exists() ? withId(snap) : null;
};

/** El cliente registra su reclamo desde la página del pedido. */
export const createClaim = async (order, { type, description, photoUrl }) => {
  if (!CLAIMABLE_ORDER_STATUSES.includes(order.status)) {
    throw new Error('Solo puedes reclamar pedidos confirmados, enviados o entregados.');
  }
  if (!CLAIM_TYPES.some((t) => t.id === type)) throw new Error('Elige el tipo de problema.');
  const text = (description || '').trim();
  if (text.length < 10) throw new Error('Cuéntanos el problema con un poco más de detalle (mínimo 10 caracteres).');
  const photo = (photoUrl || '').trim();
  if (photo && !/^https:\/\/.+/.test(photo)) throw new Error('El enlace de la foto debe empezar con https://');

  const existing = await getClaim(order.code);
  if (existing) throw new Error('Ya registraste un reclamo para este pedido. Te responderemos pronto.');

  await setDoc(doc(db, 'claims', order.code), {
    orderCode: order.code,
    userId: order.userId ?? null,
    customer: order.customer,
    type,
    description: text.slice(0, 1000),
    photoUrl: photo ? photo.slice(0, 500) : null,
    status: 'abierto',
    history: [{ status: 'abierto', at: Date.now(), note: 'Reclamo registrado por el cliente.', by: 'cliente' }],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
};

export const listClaims = async (max = 500) => {
  const snap = await getDocs(query(collection(db, 'claims'), orderBy('createdAt', 'desc'), limit(max)));
  return snap.docs.map(withId);
};

/** Soporte / admin / dueño cambia el estado del reclamo y deja una respuesta (el cliente la ve). */
export const updateClaimStatus = async (claim, status, note, staffEmail) => {
  if (!CLAIM_STATUS[status]) throw new Error('Estado no válido.');
  const text = (note || '').trim().slice(0, 500);
  if ((status === 'resuelto' || status === 'rechazado') && !text) {
    throw new Error('Escribe una respuesta para el cliente antes de cerrar el reclamo.');
  }
  await updateDoc(doc(db, 'claims', claim.code ?? claim.id), {
    status,
    assignedTo: staffEmail ?? null,
    history: [...claim.history, { status, at: Date.now(), note: text || null, by: staffEmail ?? 'equipo' }],
    updatedAt: serverTimestamp(),
  });
};
