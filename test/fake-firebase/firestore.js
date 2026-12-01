// Firestore falso en memoria con una réplica de firestore.rules (solo para pruebas E2E).
import { state, persist, delay, fbError } from './store';

export class Timestamp {
  constructor(ms) { this.ms = ms; this.seconds = Math.floor(ms / 1000); this.nanoseconds = 0; }
  toDate() { return new Date(this.ms); }
  toMillis() { return this.ms; }
}
const SERVER_TS = { __serverTimestamp: true };
export const serverTimestamp = () => SERVER_TS;
const DELETE_FIELD = { __deleteField: true };
export const deleteField = () => DELETE_FIELD;
const stripDeleted = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== DELETE_FIELD));

// ---------- serialización ----------
const ser = (v) => {
  if (v instanceof Timestamp) return { __ts: v.ms };
  if (Array.isArray(v)) return v.map(ser);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, ser(x)]));
  return v;
};
const de = (v) => {
  if (v && typeof v === 'object' && '__ts' in v) return new Timestamp(v.__ts);
  if (Array.isArray(v)) return v.map(de);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, de(x)]));
  return v;
};
const resolveTs = (v, now) => {
  if (v === SERVER_TS) return new Timestamp(now);
  if (v === DELETE_FIELD) return v;
  if (Array.isArray(v)) return v.map((x) => resolveTs(x, now));
  if (v && typeof v === 'object' && !(v instanceof Timestamp)) {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolveTs(x, now)]));
  }
  return v;
};
const assertNoUndefined = (v, path = '') => {
  if (v === undefined) throw fbError('invalid-argument', `Unsupported field value: undefined (${path})`);
  if (v && typeof v === 'object' && v !== SERVER_TS && !(v instanceof Timestamp)) {
    Object.entries(v).forEach(([k, x]) => assertNoUndefined(x, `${path}.${k}`));
  }
};

// ---------- referencias ----------
export const getFirestore = () => ({ type: 'fake-firestore' });
export const collection = (_db, name) => ({ type: 'collection', path: name });
export const doc = (a, col, id) => {
  if (a?.type === 'collection') return { type: 'doc', col: a.path, id: Math.random().toString(36).slice(2, 22), get path() { return `${this.col}/${this.id}`; } };
  return { type: 'doc', col, id, path: `${col}/${id}` };
};
export const where = (field, op, value) => ({ kind: 'where', field, op, value });
export const orderBy = (field, dir = 'asc') => ({ kind: 'orderBy', field, dir });
export const limit = (n) => ({ kind: 'limit', n });
export const query = (ref, ...constraints) => ({ type: 'query', path: ref.path, constraints });

const read = (path, docs = state.docs) => (docs[path] ? de(docs[path]) : null);
const snap = (ref, data) => ({ id: ref.id, ref, exists: () => data != null, data: () => (data == null ? undefined : data) });

// ---------- réplica de las reglas ----------
const auth = () => (state.currentUid ? state.users[state.currentUid] : null);
const staffRole = (docs = state.docs) => {
  const d = auth() && docs[`admins/${auth().uid}`];
  return d ? (de(d).role ?? 'dueno') : null;
};
const isAdmin = (docs = state.docs) => !!staffRole(docs); // = pertenece al equipo
const hasRole = (roles, docs = state.docs) => roles.includes(staffRole(docs));
const ROLES = ['dueno', 'admin', 'vendedor', 'soporte'];
const str = (v, min, max) => typeof v === 'string' && v.length >= min && v.length <= max;
const optStr = (v, max) => v == null || (typeof v === 'string' && v.length <= max);
const isInt = (v) => Number.isInteger(v);
const keysOnly = (o, allowed) => Object.keys(o).every((k) => allowed.includes(k));
const changedKeys = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])]
  .filter((k) => JSON.stringify(ser(a[k])) !== JSON.stringify(ser(b[k])));
const isServerTs = (raw) => raw === SERVER_TS;

const validContact = (c) => !!c && keysOnly(c, ['customer', 'shipping', 'notes', 'createdAt'])
  && keysOnly(c.customer, ['name', 'email', 'phone'])
  && str(c.customer.name, 2, 100) && str(c.customer.email, 5, 150) && str(c.customer.phone, 9, 20)
  && keysOnly(c.shipping, ['address', 'reference'])
  && str(c.shipping.address, 5, 200) && optStr(c.shipping.reference ?? null, 200)
  && optStr(c.notes ?? null, 500);

const validNewOrder = (id, d, raw, afterDocs) => {
  const ok = keysOnly(d, ['code', 'userId', 'emailHash', 'shipping', 'items', 'productIds', 'itemsCount', 'subtotalCents',
    'totalCents', 'paymentMethod', 'operationNumber', 'status', 'history', 'stockApplied', 'createdAt', 'updatedAt'])
    && ['code', 'userId', 'emailHash', 'shipping', 'items', 'itemsCount', 'subtotalCents', 'totalCents', 'paymentMethod',
      'status', 'history', 'stockApplied', 'createdAt', 'updatedAt'].every((k) => k in d)
    && d.code === id && /^EK-[A-Z0-9]{8}$/.test(id)
    && (d.userId == null || (auth() && d.userId === auth().uid))
    && typeof d.emailHash === 'string' && /^[a-f0-9]{64}$/.test(d.emailHash)
    && keysOnly(d.shipping, ['district', 'costCents'])
    && str(d.shipping.district, 2, 60)
    && d.shipping.costCents === 500
    && Array.isArray(d.items) && d.items.length >= 1 && d.items.length <= 30
    && (d.productIds == null || (Array.isArray(d.productIds) && d.productIds.length >= 1 && d.productIds.length <= 30))
    && isInt(d.itemsCount) && d.itemsCount >= 1 && d.itemsCount <= 300
    && isInt(d.subtotalCents) && d.subtotalCents > 0 && isInt(d.totalCents)
    && d.totalCents === d.subtotalCents + d.shipping.costCents
    && ['yape', 'plin', 'transferencia', 'contraentrega'].includes(d.paymentMethod)
    && (d.operationNumber ?? null) === null && d.status === 'pendiente' && d.stockApplied === false
    && Array.isArray(d.history) && d.history.length === 1
    && isServerTs(raw.createdAt) && isServerTs(raw.updatedAt)
    && !!afterDocs[`orderContacts/${id}`];
  if (!ok) console.warn('[fake-rules] pedido inválido', d);
  return ok;
};
const validNewClaim = (id, d, raw) => {
  const o = read(`orders/${id}`);
  const ok = !!o
    && keysOnly(d, ['orderCode', 'userId', 'type', 'description', 'photoUrl', 'status', 'history', 'createdAt', 'updatedAt'])
    && d.orderCode === id
    && ['confirmado', 'enviado', 'entregado'].includes(o.status)
    && (d.userId ?? null) === (o.userId ?? null)
    && ['no_llego', 'llego_mal', 'equivocado', 'incompleto', 'otro'].includes(d.type)
    && str(d.description, 10, 1000)
    && (d.photoUrl == null || (typeof d.photoUrl === 'string' && d.photoUrl.length <= 500 && /^https:\/\/.+/.test(d.photoUrl)))
    && d.status === 'abierto' && Array.isArray(d.history) && d.history.length === 1
    && isServerTs(raw.createdAt) && isServerTs(raw.updatedAt);
  if (!ok) console.warn('[fake-rules] reclamo inválido', d);
  return ok;
};
const validClaimUpdate = (before, after, raw) =>
  keysOnly(Object.fromEntries(changedKeys(before, after).map((k) => [k, 1])), ['status', 'history', 'assignedTo', 'updatedAt'])
  && ['abierto', 'en_revision', 'resuelto', 'rechazado'].includes(after.status)
  && optStr(after.assignedTo ?? null, 150)
  && Array.isArray(after.history) && after.history.length === before.history.length + 1
  && after.history.length <= 60
  && isServerTs(raw.updatedAt);
const validCustomerReply = (before, after, raw) => {
  const last = after.history?.[after.history.length - 1];
  return ['abierto', 'en_revision'].includes(before.status)
    && keysOnly(Object.fromEntries(changedKeys(before, after).map((k) => [k, 1])), ['history', 'updatedAt'])
    && Array.isArray(after.history) && after.history.length === before.history.length + 1 && after.history.length <= 40
    && !!last && keysOnly(last, ['status', 'at', 'note', 'by']) && last.by === 'cliente'
    && last.status === before.status && str(last.note, 2, 500)
    && isServerTs(raw.updatedAt);
};
const MOVEMENT_TYPES = ['entrada', 'salida', 'ajuste', 'venta', 'cancelacion', 'edicion', 'alta'];
const validMovement = (m, raw) => {
  const ok = keysOnly(m, ['productId', 'productName', 'size', 'type', 'delta', 'before', 'after', 'reason', 'orderCode', 'byUid', 'byEmail', 'createdAt'])
    && str(m.productId, 1, 120) && str(m.productName, 0, 120) && str(m.size, 1, 10)
    && MOVEMENT_TYPES.includes(m.type)
    && isInt(m.before) && isInt(m.after) && isInt(m.delta) && m.delta !== 0
    && m.after === m.before + m.delta && m.after >= 0
    && optStr(m.reason ?? null, 200)
    && (m.orderCode == null || /^EK-[A-Z0-9]{8}$/.test(m.orderCode))
    && m.byUid === auth()?.uid && isServerTs(raw.createdAt);
  if (!ok) console.warn('[fake-rules] movimiento inválido', m);
  return ok;
};
const validRating = (r) => isInt(r.rating) && r.rating >= 1 && r.rating <= 5 && optStr(r.comment ?? null, 500);
const validNewReview = (id, d, raw) => {
  const o = read(`orders/${d.orderCode}`);
  const u = auth();
  const ok = !!u && !!o
    && keysOnly(d, ['productId', 'orderCode', 'userId', 'name', 'rating', 'comment', 'size', 'status', 'createdAt', 'updatedAt'])
    && id === `${d.orderCode}_${d.productId}`
    && d.userId === u.uid && o.userId === u.uid && o.status === 'entregado'
    && Array.isArray(o.productIds) && o.productIds.includes(d.productId)
    && str(d.name, 2, 60) && optStr(d.size ?? null, 10) && validRating(d)
    && d.status === 'publicada' && isServerTs(raw.createdAt) && isServerTs(raw.updatedAt);
  if (!ok) console.warn('[fake-rules] reseña inválida', d);
  return ok;
};
const validPaymentReport = (before, after, raw) => before.status === 'pendiente'
  && before.paymentMethod !== 'contraentrega'
  && keysOnly(Object.fromEntries(changedKeys(before, after).map((k) => [k, 1])), ['operationNumber', 'status', 'history', 'updatedAt'])
  && after.status === 'verificando' && str(after.operationNumber, 4, 30)
  && Array.isArray(after.history) && after.history.length === before.history.length + 1
  && isServerTs(raw.updatedAt);

/** Evalúa una escritura. before/after = datos; raw = datos sin resolver timestamps; afterDocs = estado tras el lote. */
const canWrite = (op, ref, before, after, raw, beforeDocs, afterDocs) => {
  const u = auth();
  const owner = hasRole(['dueno'], beforeDocs);
  const catalog = hasRole(['dueno', 'admin'], beforeDocs);
  switch (ref.col) {
    case 'categories': case 'sizes': return catalog;
    case 'products':
      if (catalog) return true;
      return op === 'update' && hasRole(['vendedor'], beforeDocs) && !!before
        && keysOnly(Object.fromEntries(changedKeys(before, after).map((k) => [k, 1])), ['stock', 'totalStock', 'soldCount', 'updatedAt']);
    case 'users':
      if (op === 'delete' || !u || u.uid !== ref.id) return false;
      if (!before) {
        return keysOnly(after, ['name', 'email', 'phone', 'createdAt']) && str(after.name, 2, 80)
          && after.email === u.email && optStr(after.phone, 20) && isServerTs(raw.createdAt);
      }
      return keysOnly(Object.fromEntries(changedKeys(before, after).map((k) => [k, 1])), ['name', 'phone'])
        && str(after.name, 2, 80) && optStr(after.phone, 20);
    case 'admins':
      if (op === 'delete') return owner && ref.id !== u?.uid;
      if (before) {
        return owner && ref.id !== u?.uid && ROLES.includes(after.role)
          && keysOnly(Object.fromEntries(changedKeys(before, after).map((k) => [k, 1])), ['role', 'updatedAt']);
      }
      return (owner && keysOnly(after, ['email', 'role', 'createdAt']) && ROLES.includes(after.role))
        || (!!u && u.uid === ref.id && !beforeDocs['meta/setup'] && afterDocs['meta/setup']?.adminUid === ref.id
          && (after.role ?? 'dueno') === 'dueno');
    case 'meta':
      if (ref.id !== 'setup' || before || op === 'delete') return false;
      return !!u && keysOnly(after, ['adminUid', 'createdAt']) && after.adminUid === u.uid
        && isServerTs(raw.createdAt) && !!afterDocs[`admins/${u.uid}`];
    case 'orders':
      if (op === 'delete') return catalog;
      if (!before) return validNewOrder(ref.id, after, raw, afterDocs);
      return hasRole(['dueno', 'admin', 'vendedor'], beforeDocs) || validPaymentReport(before, after, raw);
    case 'orderContacts':
      if (op !== 'create') return catalog;
      return (!beforeDocs[`orders/${ref.id}`] && !!afterDocs[`orders/${ref.id}`] && validContact(after))
        || (catalog && validContact(after));
    case 'stockMovements':
      if (op !== 'create') return false;
      return validMovement(after, raw) && (catalog
        || (hasRole(['vendedor'], beforeDocs) && ['venta', 'cancelacion'].includes(after.type) && typeof after.orderCode === 'string'));
    case 'reviews': {
      if (op === 'delete') return (!!u && before?.userId === u.uid) || catalog;
      if (!before) return validNewReview(ref.id, after, raw);
      const changed = Object.fromEntries(changedKeys(before, after).map((k) => [k, 1]));
      return (!!u && before.userId === u.uid && keysOnly(changed, ['rating', 'comment', 'updatedAt']) && validRating(after) && isServerTs(raw.updatedAt))
        || (hasRole(['dueno', 'admin', 'soporte'], beforeDocs) && keysOnly(changed, ['status', 'reply', 'repliedAt', 'repliedBy'])
          && ['publicada', 'oculta'].includes(after.status) && optStr(after.reply ?? null, 500));
    }
    case 'claims':
      if (op === 'delete') return owner;
      if (!before) return validNewClaim(ref.id, after, raw);
      return (hasRole(['dueno', 'admin', 'soporte'], beforeDocs) && validClaimUpdate(before, after, raw))
        || validCustomerReply(before, after, raw);
    default: return false;
  }
};
const canGet = (ref, data) => {
  const u = auth();
  switch (ref.col) {
    case 'products': return data == null || data.active === true || isAdmin();
    case 'users': return !!u && (u.uid === ref.id || hasRole(['dueno', 'admin']));
    case 'admins': return !!u && (u.uid === ref.id || isAdmin());
    case 'orderContacts': return isAdmin() || (!!u && read(`orders/${ref.id}`)?.userId === u.uid);
    case 'stockMovements': return hasRole(['dueno', 'admin', 'vendedor']);
    case 'reviews': return data == null ? isAdmin() || !!u : (data.status === 'publicada' || isAdmin() || (!!u && data.userId === u.uid));
    case 'categories': case 'sizes': case 'meta': case 'orders': case 'claims': return true;
    default: return false;
  }
};
const canList = (path, constraints) => {
  const u = auth();
  const eq = (f, v) => constraints.some((c) => c.kind === 'where' && c.field === f && c.op === '==' && c.value === v);
  switch (path) {
    case 'categories': case 'sizes': return true;
    case 'products': return isAdmin() || eq('active', true);
    case 'users': return hasRole(['dueno', 'admin']);
    case 'admins': return hasRole(['dueno']);
    case 'orders': return isAdmin() || (!!u && eq('userId', u.uid));
    case 'claims': return hasRole(['dueno', 'admin', 'soporte']) || (!!u && eq('userId', u.uid));
    case 'orderContacts': return isAdmin();
    case 'stockMovements': return hasRole(['dueno', 'admin', 'vendedor']);
    case 'reviews': return isAdmin() || eq('status', 'publicada') || (!!u && eq('userId', u.uid));
    default: return false;
  }
};
const deny = () => fbError('permission-denied', 'Missing or insufficient permissions.');

// ---------- lecturas ----------
export const getDoc = async (ref) => {
  await delay();
  const data = read(ref.path);
  if (!canGet(ref, data)) throw deny();
  return snap(ref, data);
};
export const getDocs = async (q) => {
  await delay();
  const constraints = q.constraints || [];
  if (!canList(q.path, constraints)) throw deny();
  let rows = Object.keys(state.docs)
    .filter((p) => p.startsWith(`${q.path}/`) && p.split('/').length === 2)
    .map((p) => ({ ref: doc(null, q.path, p.split('/')[1]), data: read(p) }));
  constraints.filter((c) => c.kind === 'where').forEach((c) => {
    if (c.op === '==') rows = rows.filter((r) => r.data[c.field] === c.value);
    else if (c.op === 'in') rows = rows.filter((r) => c.value.includes(r.data[c.field]));
    else throw new Error(`fake: operador ${c.op} no soportado`);
  });
  const ob = constraints.find((c) => c.kind === 'orderBy');
  if (ob) {
    const val = (r) => { const v = r.data[ob.field]; return v instanceof Timestamp ? v.ms : v; };
    rows = rows.filter((r) => r.data[ob.field] !== undefined);
    rows.sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * (ob.dir === 'desc' ? -1 : 1));
  }
  const lim = constraints.find((c) => c.kind === 'limit');
  if (lim) rows = rows.slice(0, lim.n);
  const docs = rows.map((r) => snap(r.ref, r.data));
  return { docs, empty: !docs.length, size: docs.length, forEach: (fn) => docs.forEach(fn) };
};

// ---------- escrituras (todas pasan por un lote atómico) ----------
const commitOps = (ops) => {
  const now = Date.now();
  const beforeDocs = state.docs;
  const afterDocs = { ...state.docs };
  const checks = [];
  ops.forEach(({ op, ref, data, merge }) => {
    if (data) assertNoUndefined(data);
    const prev = afterDocs[ref.path] ? de(afterDocs[ref.path]) : null;
    if (op === 'update' && !prev) throw fbError('not-found', `No document to update: ${ref.path}`);
    let next = null;
    if (op === 'set') next = merge && prev ? { ...prev, ...resolveTs(data, now) } : resolveTs(data, now);
    if (op === 'update') next = stripDeleted({ ...prev, ...resolveTs(data, now) });
    const raw = op === 'delete' ? {} : (merge || op === 'update') ? stripDeleted({ ...(prev || {}), ...data }) : data;
    if (next) afterDocs[ref.path] = ser(next); else delete afterDocs[ref.path];
    checks.push({ op: op === 'delete' ? 'delete' : prev ? 'update' : 'create', ref, before: prev, after: next, raw });
  });
  const plainAfter = Object.fromEntries(Object.entries(afterDocs).map(([k, v]) => [k, de(v)]));
  const plainBefore = Object.fromEntries(Object.entries(beforeDocs).map(([k, v]) => [k, de(v)]));
  for (const c of checks) {
    if (!canWrite(c.op, c.ref, c.before, c.after, c.raw, plainBefore, plainAfter)) {
      console.warn('[fake-rules] denegado', c.op, c.ref.path);
      throw deny();
    }
  }
  state.docs = afterDocs;
  persist();
};

export const setDoc = async (ref, data, opts = {}) => { await delay(); commitOps([{ op: 'set', ref, data, merge: !!opts.merge }]); };
export const updateDoc = async (ref, data) => { await delay(); commitOps([{ op: 'update', ref, data }]); };
export const deleteDoc = async (ref) => { await delay(); commitOps([{ op: 'delete', ref }]); };
export const writeBatch = () => {
  const ops = [];
  return {
    set(ref, data, opts = {}) { ops.push({ op: 'set', ref, data, merge: !!opts.merge }); return this; },
    update(ref, data) { ops.push({ op: 'update', ref, data }); return this; },
    delete(ref) { ops.push({ op: 'delete', ref }); return this; },
    async commit() { await delay(); commitOps(ops); },
  };
};
export const runTransaction = async (_db, fn) => {
  const ops = [];
  let wrote = false;
  const tx = {
    async get(ref) {
      if (wrote) throw new Error('Firestore transactions require all reads to be executed before all writes.');
      return getDoc(ref);
    },
    set(ref, data, opts = {}) { wrote = true; ops.push({ op: 'set', ref, data, merge: !!opts.merge }); return tx; },
    update(ref, data) { wrote = true; ops.push({ op: 'update', ref, data }); return tx; },
    delete(ref) { wrote = true; ops.push({ op: 'delete', ref }); return tx; },
  };
  const result = await fn(tx);
  commitOps(ops);
  return result;
};
