import {
  collection, deleteField, doc, getDoc, getDocs, limit, orderBy, query, runTransaction, serverTimestamp, updateDoc, where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebaseConfig';
import { STORE, MAX_QTY_PER_ITEM } from '../config/store';
import { unitPriceCents } from '../lib/format';
import { newOrderCode } from '../lib/slug';
import { canTransition, statusLabel } from '../lib/orderStatus';
import { getProductsFresh, invalidateCatalog, totalStock } from './catalog';
import { makeMovement, movementRef } from './inventory';
import { emailHash } from '../lib/hash';
import { notifyNewOrder, notifyOrderStatus } from '../lib/notify';

/*
 * Privacidad: el pedido público (orders/{code}) NO guarda nombre, correo, celular, dirección ni notas.
 * Esos datos van en orderContacts/{code}, que solo pueden leer el equipo y el dueño de la cuenta.
 * Para rastrear como invitado se compara la huella (SHA-256) del correo: orders/{code}.emailHash.
 */

const withId = (snap) => ({ id: snap.id, ...snap.data() });

/**
 * Revisa el carrito contra los productos actuales: precios vigentes, existencia y stock por talla.
 * Devuelve líneas válidas + avisos para el cliente.
 */
export const priceCart = async (cartItems) => {
  const products = await getProductsFresh(cartItems.map((i) => i.productId));
  const lines = [];
  const warnings = [];

  for (const item of cartItems) {
    const p = products.get(item.productId);
    if (!p || !p.active) {
      warnings.push(`"${item.name}" ya no está disponible y se retiró del carrito.`);
      continue;
    }
    const available = Number(p.stock?.[item.size] ?? 0);
    if (available <= 0) {
      warnings.push(`"${p.name}" talla ${item.size} se agotó y se retiró del carrito.`);
      continue;
    }
    const qty = Math.min(item.qty, available, MAX_QTY_PER_ITEM);
    if (qty < item.qty) warnings.push(`Solo hay ${available} unidad(es) de "${p.name}" talla ${item.size}. Ajustamos la cantidad.`);
    lines.push({
      key: item.key,
      productId: p.id,
      name: p.name,
      image: p.images?.[0] || '',
      size: item.size,
      color: item.color || null,
      priceCents: unitPriceCents(p),
      qty,
      available,
    });
  }

  const subtotalCents = lines.reduce((s, l) => s + l.priceCents * l.qty, 0);
  return { lines, warnings, subtotalCents };
};

const clean = (v, max) => (v ?? '').toString().trim().slice(0, max);

/** Crea el pedido. Los precios se recalculan siempre desde Firestore (nunca se confía en el carrito). */
export const createOrder = async ({ cartItems, form, user }) => {
  const { lines, warnings, subtotalCents } = await priceCart(cartItems);
  if (warnings.length) {
    const err = new Error(`Tu carrito cambió: ${warnings.join(' ')} Revisa el resumen y confirma otra vez.`);
    err.code = 'cart-changed';
    throw err;
  }
  if (!lines.length) throw new Error('Tu carrito está vacío.');
  if (!STORE.delivery.districts.includes(form.district)) throw new Error('Selecciona un distrito válido.');

  const costCents = STORE.delivery.costCents;
  const now = Date.now();
  const email = clean(form.email, 150).toLowerCase();
  const contact = {
    customer: {
      name: clean(form.name, 100),
      email,
      phone: clean(form.phone, 20),
    },
    shipping: {
      address: clean(form.address, 200),
      reference: clean(form.reference, 200) || null,
    },
    notes: clean(form.notes, 500) || null,
    createdAt: serverTimestamp(),
  };
  const order = {
    code: '',
    userId: user?.uid ?? null,
    emailHash: await emailHash(email),
    shipping: { district: form.district, costCents },
    items: lines.map(({ productId, name, image, size, color, priceCents, qty }) => ({
      productId, name, image, size, color, priceCents, qty,
    })),
    productIds: [...new Set(lines.map((l) => l.productId))], // para validar reseñas
    itemsCount: lines.reduce((s, l) => s + l.qty, 0),
    subtotalCents,
    totalCents: subtotalCents + costCents,
    paymentMethod: form.paymentMethod,
    operationNumber: null,
    status: 'pendiente',
    history: [{ status: 'pendiente', at: now, note: 'Pedido registrado desde la web.' }],
    stockApplied: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  // Pedido + datos de contacto en un solo lote atómico.
  // Reintenta en el improbable caso de colisión de código (escribir sobre uno existente es rechazado por las reglas).
  for (let attempt = 0; attempt < 4; attempt++) {
    const code = newOrderCode();
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'orders', code), { ...order, code });
      batch.set(doc(db, 'orderContacts', code), contact);
      await batch.commit();
      notifyNewOrder(withContact({ ...order, code }, contact));
      return code;
    } catch (e) {
      if (e?.code !== 'permission-denied' || attempt === 3) throw e;
      const exists = await getDoc(doc(db, 'orders', code));
      if (!exists.exists()) throw e;
    }
  }
  throw new Error('No se pudo generar el código del pedido.');
};

/** Une el pedido público con sus datos privados (si se pudieron leer). Soporta pedidos antiguos con todo junto. */
export const withContact = (order, contact) => {
  if (!order) return order;
  if (!contact) return { ...order, hasContact: Boolean(order.customer) };
  return {
    ...order,
    customer: contact.customer,
    notes: contact.notes ?? null,
    shipping: { ...order.shipping, address: contact.shipping?.address ?? '', reference: contact.shipping?.reference ?? null },
    hasContact: true,
  };
};

/** Lee los datos privados del pedido. Devuelve null si no hay permiso (invitado) o no existen. */
export const getOrderContact = async (code) => {
  try {
    const snap = await getDoc(doc(db, 'orderContacts', code));
    return snap.exists() ? snap.data() : null;
  } catch {
    return null;
  }
};

/** Todos los contactos (solo equipo), indexados por código de pedido. */
export const listOrderContacts = async () => {
  const snap = await getDocs(collection(db, 'orderContacts'));
  return new Map(snap.docs.map((d) => [d.id, d.data()]));
};

/** Pedido + contacto, para el panel o para el dueño de la cuenta. */
export const getOrderFull = async (code) => {
  const order = await getOrder(code);
  if (!order) return null;
  return withContact(order, await getOrderContact(code));
};

export const getOrder = async (code) => {
  if (!/^EK-[A-Z0-9]{8}$/.test(code || '')) return null;
  const snap = await getDoc(doc(db, 'orders', code));
  return snap.exists() ? withId(snap) : null;
};

export const trackOrder = async (code, email) => {
  const order = await getOrder(code.trim().toUpperCase());
  if (!order) return null;
  const normalized = email.trim().toLowerCase();
  const matches = order.emailHash
    ? order.emailHash === await emailHash(normalized)
    : order.customer?.email === normalized; // pedidos antiguos
  return matches ? order : null;
};

/** Revisa si todavía hay stock para todo el pedido (antes de pagar o confirmar). Devuelve los problemas. */
export const checkOrderStock = async (order) => {
  const products = await getProductsFresh(order.items.map((i) => i.productId));
  const needed = new Map();
  order.items.forEach((i) => {
    const k = `${i.productId}|${i.size}`;
    needed.set(k, { ...i, qty: (needed.get(k)?.qty ?? 0) + i.qty });
  });
  const problems = [];
  needed.forEach((i) => {
    const p = products.get(i.productId);
    const available = Number(p?.stock?.[i.size] ?? 0);
    if (!p || !p.active) problems.push({ ...i, available: 0, text: `"${i.name}" ya no está disponible.` });
    else if (available < i.qty) problems.push({ ...i, available, text: `"${i.name}" talla ${i.size}: pediste ${i.qty} y quedan ${available}.` });
  });
  return problems;
};

export const reportPayment = async (order, operationNumber) => {
  const op = operationNumber.trim();
  if (!/^[A-Za-z0-9]{4,30}$/.test(op)) throw new Error('Ingresa un número de operación válido (4 a 30 letras o números).');
  if (order.status !== 'pendiente') throw new Error('Este pedido ya no está pendiente de pago.');
  const problems = await checkOrderStock(order);
  if (problems.length) {
    throw new Error(`Lo sentimos, mientras tanto se agotó: ${problems.map((p) => p.text).join(' ')} No pagues todavía: escríbenos por WhatsApp y te ayudamos.`);
  }
  await updateDoc(doc(db, 'orders', order.code), {
    operationNumber: op,
    status: 'verificando',
    history: [...order.history, { status: 'verificando', at: Date.now(), note: `Cliente registró la operación N° ${op}.` }],
    updatedAt: serverTimestamp(),
  });
};

export const listMyOrders = async (uid) => {
  const snap = await getDocs(query(collection(db, 'orders'), where('userId', '==', uid)));
  return snap.docs.map(withId).sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
};

export const listAllOrders = async (max = 500) => {
  const snap = await getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(max)));
  return snap.docs.map(withId);
};

/** Pedidos + datos de contacto (solo equipo). */
export const listAllOrdersFull = async (max = 500) => {
  const [orders, contacts] = await Promise.all([listAllOrders(max), listOrderContacts()]);
  return orders.map((o) => withContact(o, contacts.get(o.code)));
};

/**
 * Pedidos antiguos (creados antes de separar los datos privados): mueve nombre, correo, celular,
 * dirección y notas a orderContacts y los borra del pedido público. Solo dueño / administrador.
 */
export const migrateLegacyOrders = async () => {
  const orders = await listAllOrders(2000);
  const legacy = orders.filter((o) => o.customer);
  for (const o of legacy) {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orderContacts', o.code), {
      customer: o.customer,
      shipping: { address: o.shipping?.address ?? '', reference: o.shipping?.reference ?? null },
      notes: o.notes ?? null,
      createdAt: o.createdAt ?? serverTimestamp(),
    });
    batch.update(doc(db, 'orders', o.code), {
      customer: deleteField(),
      notes: deleteField(),
      shipping: { district: o.shipping?.district ?? '', costCents: o.shipping?.costCents ?? 0 },
      emailHash: await emailHash(o.customer.email),
      productIds: [...new Set(o.items.map((i) => i.productId))],
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  }
  // Pedidos sin productIds (creados antes de las reseñas): se completan para poder reseñarlos.
  const noIds = orders.filter((o) => !o.customer && !Array.isArray(o.productIds));
  for (const o of noIds) {
    await updateDoc(doc(db, 'orders', o.code), { productIds: [...new Set(o.items.map((i) => i.productId))], updatedAt: serverTimestamp() });
  }
  return legacy.length + noIds.length;
};

/**
 * Cambia el estado de un pedido (solo admin). Al CONFIRMAR descuenta el stock por talla;
 * al CANCELAR un pedido que ya lo había descontado, lo devuelve. Todo en una transacción.
 */
export const changeOrderStatus = async (code, newStatus, note) => {
  await runTransaction(db, async (tx) => {
    const orderRef = doc(db, 'orders', code);
    const orderSnap = await tx.get(orderRef);
    if (!orderSnap.exists()) throw new Error('Pedido no encontrado.');
    const order = orderSnap.data();

    if (!canTransition(order.status, newStatus)) {
      throw new Error(`No se puede pasar de "${statusLabel(order.status)}" a "${statusLabel(newStatus)}".`);
    }

    const applyStock = newStatus === 'confirmado' && !order.stockApplied;
    const restoreStock = newStatus === 'cancelado' && order.stockApplied;

    // Lecturas primero (requisito de las transacciones de Firestore).
    const productIds = [...new Set(order.items.map((i) => i.productId))];
    const productSnaps = applyStock || restoreStock
      ? await Promise.all(productIds.map((id) => tx.get(doc(db, 'products', id))))
      : [];
    const products = new Map(productSnaps.filter((s) => s.exists()).map((s) => [s.id, s.data()]));

    if (applyStock || restoreStock) {
      const sign = applyStock ? -1 : 1;
      const updated = new Map();
      const movements = [];
      for (const item of order.items) {
        const p = updated.get(item.productId) ?? (products.get(item.productId) && {
          stock: { ...(products.get(item.productId).stock || {}) },
          soldCount: products.get(item.productId).soldCount || 0,
        });
        if (!p) {
          if (applyStock) throw new Error(`"${item.name}" ya no existe en el catálogo.`);
          continue;
        }
        const current = Number(p.stock[item.size] ?? 0);
        if (applyStock && current < item.qty) {
          throw new Error(`Stock insuficiente de "${item.name}" talla ${item.size} (quedan ${current}).`);
        }
        p.stock[item.size] = current + sign * item.qty;
        p.soldCount = Math.max(0, p.soldCount - sign * item.qty);
        updated.set(item.productId, p);
        movements.push(makeMovement({
          productId: item.productId, productName: item.name, size: item.size,
          before: current, after: current + sign * item.qty,
          type: applyStock ? 'venta' : 'cancelacion',
          reason: applyStock ? `Pedido ${code} confirmado` : `Pedido ${code} cancelado`,
          orderCode: code,
        }));
      }
      updated.forEach((p, id) => {
        tx.update(doc(db, 'products', id), {
          stock: p.stock, totalStock: totalStock(p.stock), soldCount: p.soldCount, updatedAt: serverTimestamp(),
        });
      });
      // Kardex: un movimiento por prenda, en la misma transacción.
      movements.forEach((m) => tx.set(movementRef(), m));
    }

    tx.update(orderRef, {
      status: newStatus,
      stockApplied: applyStock ? true : restoreStock ? false : order.stockApplied,
      history: [...order.history, { status: newStatus, at: Date.now(), note: (note || '').trim().slice(0, 300) || null }],
      updatedAt: serverTimestamp(),
    });
  });
  invalidateCatalog();
  // Aviso por correo al cliente (solo si EmailJS está configurado; nunca bloquea).
  getOrderFull(code).then((o) => o?.customer && notifyOrderStatus(o, newStatus, note)).catch(() => {});
};
