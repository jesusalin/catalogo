/**
 * Pruebas de integración: servicios reales de la app + Firebase falso (réplica de firestore.rules).
 * Cubre roles, privacidad de los pedidos, delivery fijo, stock, reclamos (con respuestas del cliente),
 * migración de pedidos antiguos y los cálculos de reportes.
 *
 * Ejecutar con:  npm run test:integration
 */
import * as A from '../../src/services/auth.js';
import * as O from '../../src/services/orders.js';
import * as C from '../../src/services/claims.js';
import * as CAT from '../../src/services/catalog.js';
import * as INV from '../../src/services/inventory.js';
import * as REV from '../../src/services/reviews.js';
import { buildClaimsReport, buildSalesReport } from '../../src/lib/reports.js';
import { toCsv } from '../../src/lib/csv.js';
import { auth, db } from '../../src/firebaseConfig.js';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { state } from '../fake-firebase/store.js';

let passed = 0;
const failures = [];
const ok = (cond, name) => {
  if (cond) { passed++; console.log(`  ✔ ${name}`); } else { failures.push(name); console.log(`  ✖ ${name}`); }
};
const denied = async (fn, name) => {
  try { await fn(); ok(false, `${name} (debió negarse)`); } catch (e) {
    ok(e.code === 'permission-denied' || /permiso|insufficient/i.test(e.message), name);
  }
};
const section = (t) => console.log(`\n${t}`);

const PASS = 'Clave1234';
const reg = async (email, name) => { await A.logout(); return A.register({ name, email, password: PASS, phone: '999888777' }); };
const login = (email) => A.login(email, PASS);
const form = (over = {}) => ({
  name: 'Cliente Prueba', email: 'cliente@eark.pe', phone: '999888777', district: 'Ate',
  address: 'Av. Siempre Viva 123', reference: 'Puerta azul', notes: 'Llamar antes', paymentMethod: 'yape', ...over,
});
const item = (pid, qty = 1, size = 'M') => ({ key: `${pid}-${size}`, productId: pid, name: 'Polo Test', size, qty });

// ------------------------------------------------------------------
section('Roles');
const owner = await reg('dueno@eark.pe', 'Dueño Uno');
await A.claimFirstAdmin(owner);
ok((await A.getStaff(owner.uid))?.role === 'dueno', 'el primer administrador queda como Dueño');
const pid = await CAT.saveProduct(null, { name: 'Polo Test', categoryId: 'polos', gender: 'unisex', price: 50, stock: { M: 3, L: 1 }, active: true, images: [] });
const vend = await reg('vende@eark.pe', 'Vendedor');
const sop = await reg('soporte@eark.pe', 'Soporte');
const cli = await reg('cliente@eark.pe', 'Cliente Prueba');
await reg('otro@eark.pe', 'Otro Cliente');
await login('dueno@eark.pe');
await A.addAdminByEmail('vende@eark.pe', 'vendedor');
await A.addAdminByEmail('soporte@eark.pe', 'admin');
await A.setAdminRole(sop.uid, 'soporte');
ok((await A.getStaff(sop.uid)).role === 'soporte', 'el dueño cambia un rol');
await denied(() => A.setAdminRole(owner.uid, 'vendedor'), 'el dueño no puede cambiarse su propio rol');

// ------------------------------------------------------------------
section('Privacidad de pedidos');
await login('cliente@eark.pe');
const code = await O.createOrder({ cartItems: [item(pid, 2)], form: form(), user: auth.currentUser });
const pub = await O.getOrder(code);
ok(pub && !pub.customer && !pub.notes && !pub.shipping.address, 'el pedido público no tiene nombre, correo, celular, dirección ni notas');
ok(/^[a-f0-9]{64}$/.test(pub.emailHash), 'el pedido guarda solo la huella del correo');
ok((await O.getOrderFull(code)).customer?.name === 'Cliente Prueba', 'el dueño de la cuenta ve sus datos');

await A.logout();
ok((await O.getOrderContact(code)) === null, 'un invitado no puede leer los datos del cliente');
ok((await O.trackOrder(code, 'CLIENTE@eark.pe '))?.code === code, 'rastrear con el correo correcto funciona (sin importar mayúsculas)');
ok((await O.trackOrder(code, 'otro@correo.com')) === null, 'rastrear con otro correo no muestra el pedido');

await login('otro@eark.pe');
ok((await O.getOrderContact(code)) === null, 'otro cliente no puede leer los datos de ese pedido');
await denied(() => O.listOrderContacts(), 'un cliente no puede listar los datos de contacto');

const guestCode = await (async () => { await A.logout(); return O.createOrder({ cartItems: [item(pid, 1)], form: form({ email: 'invitado@eark.pe', paymentMethod: 'plin' }), user: null }); })();
ok(Boolean(guestCode), 'un invitado puede comprar');

await login('soporte@eark.pe');
ok((await O.listAllOrdersFull()).find((o) => o.code === code)?.customer?.email === 'cliente@eark.pe', 'el equipo ve los datos del cliente en el panel');

// ------------------------------------------------------------------
section('Delivery fijo (reglas)');
await A.logout();
const tampered = { ...pub, code: 'EK-TAMPER01', shipping: { district: 'Ate', costCents: 0 }, totalCents: pub.subtotalCents, status: 'pendiente', history: [{ status: 'pendiente', at: Date.now() }], stockApplied: false, operationNumber: null, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
delete tampered.id;
const { writeBatch } = await import('firebase/firestore');
await denied(async () => {
  const b = writeBatch(db);
  b.set(doc(db, 'orders', 'EK-TAMPER01'), tampered);
  b.set(doc(db, 'orderContacts', 'EK-TAMPER01'), { customer: { name: 'Hack', email: 'h@h.pe', phone: '999999999' }, shipping: { address: 'Calle 123', reference: null }, notes: null, createdAt: serverTimestamp() });
  await b.commit();
}, 'un pedido con delivery en S/ 0 es rechazado');
await denied(() => setDoc(doc(db, 'orders', 'EK-NOCONTCT'), { ...tampered, code: 'EK-NOCONTCT', shipping: { district: 'Ate', costCents: 500 }, totalCents: pub.subtotalCents + 500 }),
  'un pedido sin datos de contacto es rechazado');

// ------------------------------------------------------------------
section('Stock antes de pagar');
await login('otro@eark.pe');
const lastUnit = await O.createOrder({ cartItems: [item(pid, 1, 'L')], form: form({ email: 'otro@eark.pe' }), user: auth.currentUser });
await A.logout();
const rival = await O.createOrder({ cartItems: [item(pid, 1, 'L')], form: form({ email: 'rival@eark.pe' }), user: null });
await login('vende@eark.pe');
await O.changeOrderStatus(lastUnit, 'confirmado'); // se vende la última L
await A.logout();
const rivalOrder = await O.getOrder(rival);
ok((await O.checkOrderStock(rivalOrder)).length === 1, 'detecta que la talla se agotó');
try {
  await O.reportPayment(rivalOrder, '12345678');
  ok(false, 'no deja registrar el pago si ya no hay stock');
} catch (e) {
  ok(/agotó/.test(e.message), 'no deja registrar el pago si ya no hay stock');
}

// ------------------------------------------------------------------
section('Permisos por rol en pedidos y catálogo');
await login('soporte@eark.pe');
await denied(() => O.changeOrderStatus(code, 'confirmado'), 'soporte no cambia el estado de un pedido');
await denied(() => CAT.saveProduct(pid, { name: 'X', categoryId: 'polos', gender: 'unisex', price: 1, stock: { M: 1 }, active: true, images: [] }), 'soporte no edita el catálogo');
await denied(() => A.listUsers(), 'soporte no ve la lista de clientes');
await login('vende@eark.pe');
await O.changeOrderStatus(code, 'confirmado');
await O.changeOrderStatus(code, 'enviado');
ok((await CAT.getProduct(pid)).stock.M === 1, 'el vendedor confirma y se descuenta el stock');
await denied(() => CAT.saveProduct(pid, { name: 'Hack', categoryId: 'polos', gender: 'unisex', price: 1, stock: { M: 99 }, active: true, images: [] }), 'el vendedor no edita productos');
await denied(() => A.addAdminByEmail('cliente@eark.pe', 'dueno'), 'el vendedor no agrega personas al equipo');

// ------------------------------------------------------------------
section('Reclamos');
await A.logout();
const order = await O.getOrder(code);
await C.createClaim(order, { type: 'no_llego', description: 'Ya pasaron 3 días y no llega', photoUrl: '' });
const claim0 = await C.getClaim(code);
ok(claim0?.status === 'abierto' && !claim0.customer, 'el cliente crea un reclamo sin datos personales');
await denied(async () => C.updateClaimStatus(await C.getClaim(code), 'resuelto', 'listo', 'x'), 'el cliente no puede cerrar su reclamo');
await C.addClaimReply(await C.getClaim(code), 'Mi número de casa es el 123-B');
ok((await C.getClaim(code)).history.at(-1).by === 'cliente', 'el cliente puede responder');
ok(C.awaitingTeam(await C.getClaim(code)), 'el panel marca que el cliente respondió');
await denied(async () => {
  const c = await C.getClaim(code);
  const { updateDoc } = await import('firebase/firestore');
  await updateDoc(doc(db, 'claims', code), { history: [...c.history, { status: 'resuelto', at: Date.now(), note: 'me lo resuelvo', by: 'cliente' }], updatedAt: serverTimestamp() });
}, 'el cliente no puede cambiar el estado al responder');
try { await C.createClaim(order, { type: 'otro', description: 'Segundo reclamo igual' }); ok(false, 'solo un reclamo por pedido'); } catch { ok(true, 'solo un reclamo por pedido'); }

await login('vende@eark.pe');
await denied(() => C.listClaims(), 'el vendedor no ve reclamos');
await login('soporte@eark.pe');
const full = await C.listClaimsFull();
ok(full.length === 1 && full[0].customer?.phone === '999888777', 'soporte ve el reclamo con el celular del cliente');
await C.updateClaimStatus(await C.getClaimFull(code), 'en_revision', 'Revisando con el courier', 'soporte@eark.pe');
await C.updateClaimStatus(await C.getClaimFull(code), 'resuelto', 'Se reenvió el pedido', 'soporte@eark.pe');
const closed = await C.getClaim(code);
ok(closed.status === 'resuelto' && closed.history.length === 4, 'soporte resuelve con historial completo');
await A.logout();
try { await C.addClaimReply(closed, 'otra cosa'); ok(false, 'no se responde un reclamo cerrado'); } catch { ok(true, 'no se responde un reclamo cerrado'); }

// ------------------------------------------------------------------
section('Migración de pedidos antiguos');
state.docs['orders/EK-LEGACY01'] = {
  code: 'EK-LEGACY01', userId: null, status: 'entregado', paymentMethod: 'yape', items: [{ productId: pid, name: 'Polo Test', size: 'M', qty: 1, priceCents: 5000 }],
  itemsCount: 1, subtotalCents: 5000, totalCents: 5500, history: [{ status: 'pendiente', at: 1 }], stockApplied: true,
  customer: { name: 'Antiguo', email: 'antiguo@eark.pe', phone: '911111111' },
  shipping: { district: 'Lince', address: 'Jr. Antiguo 456', reference: null, costCents: 500 }, notes: null,
  createdAt: { __ts: Date.now() - 86400000 }, updatedAt: { __ts: Date.now() - 86400000 },
};
await login('dueno@eark.pe');
ok((await O.migrateLegacyOrders()) === 1, 'migra 1 pedido antiguo');
const migrated = await O.getOrder('EK-LEGACY01');
ok(!migrated.customer && !migrated.shipping.address && migrated.shipping.district === 'Lince', 'el pedido antiguo queda sin datos personales');
ok((await O.getOrderFull('EK-LEGACY01')).customer.email === 'antiguo@eark.pe', 'sus datos quedan en la colección protegida');
await A.logout();
ok((await O.trackOrder('EK-LEGACY01', 'antiguo@eark.pe'))?.code === 'EK-LEGACY01', 'el pedido antiguo se puede seguir rastreando');

// ------------------------------------------------------------------
section('Reportes');
await login('dueno@eark.pe');
const orders = await O.listAllOrdersFull();
const sales = buildSalesReport(orders, 30);
ok(sales.salesCount === 3 && sales.revenue === 10500 + 5500 + 5500, `ventas confirmadas del periodo (${sales.salesCount} pedidos)`);
ok(sales.series.length === 30 && sales.series.reduce((s, b) => s + b.total, 0) === sales.revenue, 'la serie diaria suma el total');
ok(sales.topProducts[0]?.name === 'Polo Test', 'ranking de productos');
const claimsRep = buildClaimsReport(await C.listClaimsFull(), sales.orders, 30);
ok(claimsRep.total === 1 && claimsRep.avgResolutionHours !== null, 'reporte de reclamos con tiempo de resolución');
ok(toCsv(['a', 'b'], [['x;y', 'ñ "z"']]) === 'a;b\r\n"x;y";"ñ ""z"""', 'el CSV escapa separadores y comillas');

// ------------------------------------------------------------------
section('Kardex (historial de inventario)');
await login('dueno@eark.pe');
let movs = await INV.listMovements();
ok(movs.some((m) => m.type === 'alta' && m.productId === pid), 'crear un producto registra el alta de stock');
ok(movs.filter((m) => m.type === 'venta' && m.orderCode === code).length === 1, 'confirmar un pedido registra la venta');
const venta = movs.find((m) => m.type === 'venta' && m.orderCode === code);
ok(venta.delta === -2 && venta.after === venta.before - 2 && venta.byEmail === 'vende@eark.pe', 'la venta guarda cantidad, antes/después y quién la hizo');
const stockM = (await CAT.getProduct(pid)).stock.M;
await INV.registerMovement({ productId: pid, size: 'M', kind: 'entrada', qty: 10, reason: 'Llegó pedido del proveedor' });
ok((await CAT.getProduct(pid)).stock.M === stockM + 10, 'una entrada suma al stock');
await INV.registerMovement({ productId: pid, size: 'M', kind: 'ajuste', qty: 7, reason: 'Conteo físico' });
ok((await CAT.getProduct(pid)).stock.M === 7, 'un ajuste deja la cantidad contada');
try { await INV.registerMovement({ productId: pid, size: 'M', kind: 'salida', qty: 50, reason: 'Merma' }); ok(false, 'no deja stock negativo'); } catch { ok(true, 'no deja stock negativo'); }
const p0 = await CAT.getProduct(pid);
await CAT.saveProduct(pid, { ...p0, stock: { ...p0.stock, M: 9 } }, { reason: 'Corrección' });
movs = await INV.listMovements();
ok(movs.some((m) => m.type === 'edicion' && m.before === 7 && m.after === 9 && m.reason === 'Corrección'), 'editar el stock en el formulario queda en el kardex');
const { updateDoc: upd, deleteDoc: del } = await import('firebase/firestore');
await denied(() => upd(doc(db, 'stockMovements', movs[0].id), { reason: 'cambiado' }), 'nadie puede editar un movimiento');
await denied(() => del(doc(db, 'stockMovements', movs[0].id)), 'nadie puede borrar un movimiento');
await login('vende@eark.pe');
ok((await INV.listMovements()).length > 0, 'el vendedor puede consultar el kardex');
await denied(() => INV.registerMovement({ productId: pid, size: 'M', kind: 'entrada', qty: 1, reason: 'Intento' }), 'el vendedor no registra entradas manuales');
await login('soporte@eark.pe');
await denied(() => INV.listMovements(), 'soporte no ve el kardex');

// ------------------------------------------------------------------
section('Reseñas');
await login('cliente@eark.pe');
ok((await REV.reviewableOrders(cli.uid, pid)).length === 0, 'no se puede reseñar un pedido que aún no se entrega');
await denied(() => REV.createReview({ user: auth.currentUser, profileName: 'Cliente Prueba', productId: pid, orderCode: code, size: 'M', rating: 5, comment: 'Antes de tiempo' }),
  'las reglas rechazan la reseña de un pedido no entregado');
await login('vende@eark.pe');
await O.changeOrderStatus(code, 'entregado');
await login('cliente@eark.pe');
const reviewable = await REV.reviewableOrders(cli.uid, pid);
ok(reviewable.length === 1 && reviewable[0].orderCode === code, 'con el pedido entregado ya puede reseñar');
await REV.createReview({ user: auth.currentUser, profileName: 'Cliente Prueba', productId: pid, ...reviewable[0], rating: 4, comment: 'Buena tela, talla exacta' });
let pubReviews = await REV.listProductReviews(pid);
ok(pubReviews.length === 1 && pubReviews[0].name === 'Cliente P.', 'la reseña se publica con el nombre abreviado');
ok((await REV.reviewableOrders(cli.uid, pid)).length === 0, 'no se puede reseñar dos veces el mismo producto del pedido');
await REV.updateMyReview(pubReviews[0], { rating: 5, comment: 'Mejor de lo esperado' });
ok((await REV.listProductReviews(pid))[0].rating === 5, 'el cliente puede corregir su reseña');
await login('otro@eark.pe');
await denied(() => REV.createReview({ user: auth.currentUser, profileName: 'Otro', productId: pid, orderCode: code, size: 'M', rating: 1, comment: 'falsa' }),
  'otro cliente no puede reseñar un pedido ajeno');
await denied(() => REV.updateMyReview(pubReviews[0], { rating: 1, comment: 'hack' }), 'otro cliente no puede editar una reseña ajena');
await A.logout();
ok((await REV.listProductReviews(pid)).length === 1, 'un visitante ve las reseñas publicadas');
await login('soporte@eark.pe');
await REV.replyReview(pubReviews[0].id, '¡Gracias por tu compra!', 'soporte@eark.pe');
await REV.setReviewStatus(pubReviews[0].id, 'oculta');
await A.logout();
ok((await REV.listProductReviews(pid)).length === 0, 'una reseña oculta por soporte deja de verse');
ok(REV.summarize([{ rating: 5 }, { rating: 4 }]).avg === 4.5, 'promedio de estrellas');

// ------------------------------------------------------------------
console.log(`\n${passed} pruebas OK${failures.length ? `, ${failures.length} FALLARON:\n - ${failures.join('\n - ')}` : ''}`);
if (failures.length) process.exit(1);
