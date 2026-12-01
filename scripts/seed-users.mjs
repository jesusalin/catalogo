/**
 * Seeder de usuarios del equipo y clientes de ejemplo (EARK Store).
 *
 * Crea (o actualiza, si ya existen) las cuentas en Firebase Authentication y sus documentos:
 *   users/{uid}   → { name, email, phone, createdAt }
 *   admins/{uid}  → { email, role, createdAt }   (solo miembros del equipo)
 *   meta/setup    → { adminUid, createdAt }       (solo si aún no existe)
 *
 * Usa Firebase Admin, que no pasa por firestore.rules. Ejecútalo solo en tu PC.
 *
 * Uso:
 *   1. npm i -D firebase-admin
 *   2. Consola Firebase → ⚙️ Configuración del proyecto → Cuentas de servicio →
 *      "Generar nueva clave privada" → guarda el archivo como scripts/serviceAccountKey.json
 *   3. npm run seed:users
 *
 * Se puede ejecutar varias veces: no duplica usuarios y vuelve a poner las contraseñas de abajo.
 *
 * Antes de usar la tienda en serio:
 *   npm run seed:users -- --remove      → BORRA estas cuentas de demostración (Auth + users + admins)
 *   SEED_PASSWORD=MiClaveSegura2026 npm run seed:users   → usa esa contraseña para todas las cuentas
 *   (en Windows PowerShell:  $env:SEED_PASSWORD="MiClaveSegura2026"; npm run seed:users)
 */
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

// ---------------- Usuarios a crear ----------------
// role: 'dueno' | 'admin' | 'vendedor' | 'soporte' | null (null = cliente, sin acceso al panel)
const USERS = [
  { email: 'admin@gmail.com', password: 'admin123', name: 'Administrador EARK', phone: '934420700', role: 'dueno' },
  { email: 'administrador@gmail.com', password: 'admin123', name: 'Carla Administradora', phone: '911111111', role: 'admin' },
  { email: 'vendedor@gmail.com', password: 'vendedor123', name: 'Diego Vendedor', phone: '922222222', role: 'vendedor' },
  { email: 'soporte@gmail.com', password: 'soporte123', name: 'Lucía Soporte', phone: '933333333', role: 'soporte' },
  { email: 'cliente@gmail.com', password: 'cliente123', name: 'Mario Cliente', phone: '944444444', role: null },
];

const ROLES = ['dueno', 'admin', 'vendedor', 'soporte'];
const REMOVE = process.argv.includes('--remove');
const OVERRIDE_PASSWORD = process.env.SEED_PASSWORD || null;
const WEAK = (p) => p.length < 10 || /^(admin|cliente|vendedor|soporte)\d*$/i.test(p);

// ---------------- Conexión ----------------
const keyPath = process.env.SERVICE_ACCOUNT
  || fileURLToPath(new URL('./serviceAccountKey.json', import.meta.url));

if (!existsSync(keyPath)) {
  console.error(`\n✖ No encontré la clave de servicio en: ${keyPath}`);
  console.error('  Descárgala en Consola Firebase → Configuración del proyecto → Cuentas de servicio → "Generar nueva clave privada"');
  console.error('  y guárdala como scripts/serviceAccountKey.json (NO la subas a GitHub).\n');
  process.exit(1);
}

const serviceAccount = JSON.parse(readFileSync(keyPath, 'utf8'));
initializeApp({ credential: cert(serviceAccount) });
const auth = getAuth();
const db = getFirestore();

// ---------------- Lógica ----------------
const upsertAuthUser = async ({ email, password, name }) => {
  try {
    const existing = await auth.getUserByEmail(email);
    await auth.updateUser(existing.uid, { password, displayName: name, disabled: false });
    return { uid: existing.uid, created: false };
  } catch (e) {
    if (e?.code !== 'auth/user-not-found') throw e;
    const user = await auth.createUser({ email, password, displayName: name, emailVerified: true });
    return { uid: user.uid, created: true };
  }
};

const seedUser = async (u) => {
  if (u.role !== null && !ROLES.includes(u.role)) throw new Error(`Rol no válido para ${u.email}: ${u.role}`);
  if ((OVERRIDE_PASSWORD || u.password).length < 6) throw new Error(`La contraseña de ${u.email} debe tener al menos 6 caracteres.`);

  const email = u.email.trim().toLowerCase();
  const password = OVERRIDE_PASSWORD || u.password;
  const { uid, created } = await upsertAuthUser({ ...u, email, password });

  // Perfil (users/{uid}): conserva la fecha de registro si ya existía.
  const userRef = db.doc(`users/${uid}`);
  const userSnap = await userRef.get();
  await userRef.set({
    name: u.name,
    email,
    phone: u.phone || null,
    createdAt: userSnap.exists ? userSnap.get('createdAt') : FieldValue.serverTimestamp(),
  });

  // Equipo (admins/{uid}): mismo formato que el admin existente + el campo role.
  const adminRef = db.doc(`admins/${uid}`);
  if (u.role) {
    const adminSnap = await adminRef.get();
    await adminRef.set({
      email,
      role: u.role,
      createdAt: adminSnap.exists ? adminSnap.get('createdAt') : FieldValue.serverTimestamp(),
    });
  } else {
    await adminRef.delete(); // un cliente no debe tener acceso al panel
  }

  return { uid, email, role: u.role, created, password };
};

/** Borra las cuentas de demostración (Authentication + users + admins). meta/setup se conserva. */
const removeUser = async (u) => {
  const email = u.email.trim().toLowerCase();
  try {
    const existing = await auth.getUserByEmail(email);
    await Promise.all([db.doc(`users/${existing.uid}`).delete(), db.doc(`admins/${existing.uid}`).delete()]);
    await auth.deleteUser(existing.uid);
    return { correo: email, estado: 'eliminado' };
  } catch (e) {
    if (e?.code === 'auth/user-not-found') return { correo: email, estado: 'no existía' };
    throw e;
  }
};

const main = async () => {
  console.log(`\nProyecto: ${serviceAccount.project_id}\n`);
  if (REMOVE) {
    const removed = [];
    for (const u of USERS) removed.push(await removeUser(u));
    console.table(removed);
    console.log('\n✔ Cuentas de demostración eliminadas. Asegúrate de que otra cuenta tuya siga siendo Dueño.\n');
    return;
  }
  const results = [];
  for (const u of USERS) {
    results.push(await seedUser(u));
  }

  // meta/setup marca que la tienda ya tiene dueño (así /admin/setup queda bloqueado).
  const owner = results.find((r) => r.role === 'dueno');
  const setupRef = db.doc('meta/setup');
  if (owner && !(await setupRef.get()).exists) {
    await setupRef.set({ adminUid: owner.uid, createdAt: FieldValue.serverTimestamp() });
    console.log('meta/setup creado.');
  }

  console.table(results.map((r) => ({
    correo: r.email,
    contraseña: r.password,
    rol: r.role ?? 'cliente',
    estado: r.created ? 'creado' : 'actualizado',
  })));
  console.log('\n✔ Listo. Entra a /login con cualquiera de estas cuentas.\n');
  if (results.some((r) => WEAK(r.password))) {
    console.warn('⚠ Hay contraseñas de demostración débiles. Antes de usar la tienda con clientes reales:');
    console.warn('  · cámbialas con SEED_PASSWORD=TuClaveSegura npm run seed:users, o');
    console.warn('  · bórralas con npm run seed:users -- --remove\n');
  }
};

main().catch((e) => {
  console.error('\n✖ Error:', e?.message || e);
  process.exit(1);
});
