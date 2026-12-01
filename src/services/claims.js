import {
  collection, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, updateDoc,
} from 'firebase/firestore';
import { db } from '../firebaseConfig';
import { getOrderContact, listOrderContacts } from './orders';
import { notifyClaimReply, notifyClaimUpdate, notifyNewClaim } from '../lib/notify';

/*
 * Reclamos de pedidos. Un reclamo por pedido: el id del documento es el código del pedido.
 * Las reglas (firestore.rules → /claims) validan que el pedido exista y ya esté confirmado,
 * enviado o entregado. El reclamo NO guarda datos personales: el equipo los lee de orderContacts.
 * El cliente puede responder mientras el reclamo esté abierto o en revisión.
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
    type,
    description: text.slice(0, 1000),
    photoUrl: photo ? photo.slice(0, 500) : null,
    status: 'abierto',
    history: [{ status: 'abierto', at: Date.now(), note: 'Reclamo registrado por el cliente.', by: 'cliente' }],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  notifyNewClaim(order.code, claimTypeLabel(type));
};

/** Estados en los que el cliente todavía puede escribir. */
export const CLAIM_OPEN_STATUSES = ['abierto', 'en_revision'];
export const MAX_CLAIM_MESSAGES = 40;

/** El cliente agrega un mensaje a su reclamo (sin cambiar el estado). */
export const addClaimReply = async (claim, text) => {
  const note = (text || '').trim();
  if (note.length < 2) throw new Error('Escribe tu mensaje.');
  if (!CLAIM_OPEN_STATUSES.includes(claim.status)) throw new Error('Este reclamo ya está cerrado. Escríbenos por WhatsApp.');
  if (claim.history.length >= MAX_CLAIM_MESSAGES) throw new Error('El reclamo tiene demasiados mensajes. Continúa por WhatsApp.');
  await updateDoc(doc(db, 'claims', claim.id), {
    history: [...claim.history, { status: claim.status, at: Date.now(), note: note.slice(0, 500), by: 'cliente' }],
    updatedAt: serverTimestamp(),
  });
  notifyClaimReply(claim.id);
};

/** ¿El último mensaje es del cliente? (para resaltarlo en el panel) */
export const awaitingTeam = (claim) => claim.history?.[claim.history.length - 1]?.by === 'cliente'
  && CLAIM_OPEN_STATUSES.includes(claim.status);

export const listClaims = async (max = 500) => {
  const snap = await getDocs(query(collection(db, 'claims'), orderBy('createdAt', 'desc'), limit(max)));
  return snap.docs.map(withId);
};

/** Reclamos + nombre/celular del cliente (solo equipo). */
export const listClaimsFull = async (max = 500) => {
  const [claims, contacts] = await Promise.all([listClaims(max), listOrderContacts()]);
  return claims.map((c) => ({ ...c, customer: contacts.get(c.id)?.customer ?? c.customer ?? null }));
};

/** Reclamo + datos del cliente (solo equipo). */
export const getClaimFull = async (code) => {
  const [claim, contact] = await Promise.all([getClaim(code), getOrderContact(code)]);
  return claim ? { ...claim, customer: contact?.customer ?? claim.customer ?? null } : null;
};

/** Soporte / admin / dueño cambia el estado del reclamo y deja una respuesta (el cliente la ve). */
export const updateClaimStatus = async (claim, status, note, staffEmail) => {
  if (!CLAIM_STATUS[status]) throw new Error('Estado no válido.');
  const text = (note || '').trim().slice(0, 500);
  if ((status === 'resuelto' || status === 'rechazado') && !text) {
    throw new Error('Escribe una respuesta para el cliente antes de cerrar el reclamo.');
  }
  await updateDoc(doc(db, 'claims', claim.id), {
    status,
    assignedTo: staffEmail ?? null,
    history: [...claim.history, { status, at: Date.now(), note: text || null, by: staffEmail ?? 'equipo' }],
    updatedAt: serverTimestamp(),
  });
  if (claim.customer?.email) notifyClaimUpdate(claim.customer.email, claim.id, claimStatusLabel(status), text);
};
