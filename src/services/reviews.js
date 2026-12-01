import {
  collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where,
} from 'firebase/firestore';
import { db } from '../firebaseConfig';
import { listMyOrders } from './orders';

/*
 * Reseñas de productos. Id del documento: {códigoPedido}_{idProducto}.
 * Solo pueden reseñar clientes con cuenta cuyo pedido ya fue ENTREGADO (lo validan las reglas).
 */

const withId = (snap) => ({ id: snap.id, ...snap.data() });
export const reviewId = (orderCode, productId) => `${orderCode}_${productId}`;

/** "Ana María Pérez" → "Ana María P." (no se publica el apellido completo). */
export const publicName = (fullName) => {
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'Cliente';
  if (parts.length === 1) return parts[0].slice(0, 60);
  return `${parts.slice(0, -1).join(' ')} ${parts.at(-1)[0].toUpperCase()}.`.slice(0, 60);
};

export const listProductReviews = async (productId) => {
  const snap = await getDocs(query(collection(db, 'reviews'), where('productId', '==', productId), where('status', '==', 'publicada')));
  return snap.docs.map(withId).sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
};

export const summarize = (reviews) => {
  const count = reviews.length;
  const avg = count ? reviews.reduce((s, r) => s + r.rating, 0) / count : 0;
  const dist = [5, 4, 3, 2, 1].map((n) => ({ stars: n, count: reviews.filter((r) => r.rating === n).length }));
  return { count, avg, dist };
};

export const listMyReviews = async (uid) => {
  const snap = await getDocs(query(collection(db, 'reviews'), where('userId', '==', uid)));
  return snap.docs.map(withId);
};

/**
 * Pedidos entregados del usuario que incluyen este producto y todavía no tienen reseña.
 * Devuelve [{ orderCode, size }].
 */
export const reviewableOrders = async (uid, productId) => {
  const [orders, mine] = await Promise.all([listMyOrders(uid), listMyReviews(uid)]);
  const done = new Set(mine.map((r) => r.id));
  return orders
    .filter((o) => o.status === 'entregado' && o.items.some((i) => i.productId === productId))
    .filter((o) => !done.has(reviewId(o.code, productId)))
    .map((o) => ({ orderCode: o.code, size: o.items.find((i) => i.productId === productId)?.size ?? null }));
};

export const createReview = async ({ user, profileName, productId, orderCode, size, rating, comment }) => {
  const r = Number(rating);
  if (!Number.isInteger(r) || r < 1 || r > 5) throw new Error('Elige de 1 a 5 estrellas.');
  const text = (comment || '').trim();
  if (text.length > 500) throw new Error('El comentario puede tener hasta 500 caracteres.');
  await setDoc(doc(db, 'reviews', reviewId(orderCode, productId)), {
    productId,
    orderCode,
    userId: user.uid,
    name: publicName(profileName || user.displayName || user.email?.split('@')[0]),
    rating: r,
    comment: text || null,
    size: size ?? null,
    status: 'publicada',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
};

export const updateMyReview = (review, { rating, comment }) => updateDoc(doc(db, 'reviews', review.id), {
  rating: Number(rating),
  comment: (comment || '').trim() || null,
  updatedAt: serverTimestamp(),
});

export const deleteReview = (id) => deleteDoc(doc(db, 'reviews', id));

// ---------------- Panel ----------------
export const listAllReviews = async () => {
  const snap = await getDocs(collection(db, 'reviews'));
  return snap.docs.map(withId).sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
};

export const setReviewStatus = (id, status) => updateDoc(doc(db, 'reviews', id), { status });

export const replyReview = (id, reply, staffEmail) => updateDoc(doc(db, 'reviews', id), {
  reply: (reply || '').trim().slice(0, 500) || null,
  repliedAt: serverTimestamp(),
  repliedBy: staffEmail ?? null,
});

export const getReview = async (id) => {
  const snap = await getDoc(doc(db, 'reviews', id));
  return snap.exists() ? withId(snap) : null;
};
