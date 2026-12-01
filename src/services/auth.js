import {
  createUserWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc, where, query, writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebaseConfig';
import { ROLE_IDS, normalizeRole } from '../lib/roles';

const accountUrl = () => (typeof window !== 'undefined' ? `${window.location.origin}/cuenta` : undefined);
const verifyOptions = () => (accountUrl() ? { url: accountUrl() } : undefined);

export const register = async ({ name, email, password, phone }) => {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(cred.user, { displayName: name.trim() });
  const ref = doc(db, 'users', cred.user.uid);
  try {
    await setDoc(ref, { name: name.trim(), email: cred.user.email, phone: phone?.trim() || null, createdAt: serverTimestamp() });
  } catch (e) {
    // El perfil pudo crearse en paralelo (ensureProfile): solo actualizamos nombre y celular.
    if (e?.code !== 'permission-denied') throw e;
    await updateDoc(ref, { name: name.trim(), phone: phone?.trim() || null });
  }
  // Correo de verificación (si falla, la cuenta igual queda creada; se puede reenviar desde "Mi cuenta").
  sendEmailVerification(cred.user, verifyOptions()).catch((e) => console.warn('[verificación]', e?.code || e));
  return cred.user;
};

/** Reenvía el correo de verificación al usuario actual. */
export const resendVerification = () => {
  if (!auth.currentUser) throw new Error('Inicia sesión primero.');
  return sendEmailVerification(auth.currentUser, verifyOptions());
};

/** Vuelve a leer el usuario desde Firebase (para saber si ya verificó su correo). */
export const reloadUser = async () => {
  if (!auth.currentUser) return false;
  await auth.currentUser.reload();
  return auth.currentUser.emailVerified;
};

export const login = (email, password) => signInWithEmailAndPassword(auth, email.trim(), password);

export const logout = () => signOut(auth);

export const resetPassword = (email) => sendPasswordResetEmail(auth, email.trim());

export const getProfile = async (uid) => {
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
};

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

/** Crea el perfil si falta (p. ej. usuarios creados desde la consola de Firebase). */
export const ensureProfile = async (user) => {
  let existing = await getProfile(user.uid);
  if (existing) return existing;
  // Recién registrado: register() está creando el perfil; damos tiempo antes de crearlo nosotros.
  const createdAt = Date.parse(user.metadata?.creationTime || '') || 0;
  if (Date.now() - createdAt < 15_000) {
    await wait(2000);
    existing = await getProfile(user.uid);
    if (existing) return existing;
  }
  const profile = {
    name: (user.displayName || user.email.split('@')[0]).slice(0, 80).padEnd(2, '_'),
    email: user.email,
    phone: null,
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', user.uid), profile);
  } catch (e) {
    if (e?.code === 'permission-denied') return getProfile(user.uid); // ya lo creó register()
    throw e;
  }
  return { id: user.uid, ...profile };
};

export const updateMyProfile = async (user, { name, phone }) => {
  await updateDoc(doc(db, 'users', user.uid), { name: name.trim(), phone: phone?.trim() || null });
  await updateProfile(user, { displayName: name.trim() });
};

// ---------------- Equipo (administradores con rol) ----------------

/** Devuelve { role } si el usuario es parte del equipo, o null si no lo es. */
export const getStaff = async (uid) => {
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists() ? { id: snap.id, ...snap.data(), role: normalizeRole(snap.data().role) } : null;
  } catch {
    return null;
  }
};

export const checkIsAdmin = async (uid) => Boolean(await getStaff(uid));

export const getSetupState = async () => {
  const snap = await getDoc(doc(db, 'meta', 'setup'));
  return snap.exists() ? snap.data() : null;
};

/** Convierte al usuario actual en el PRIMER miembro del equipo, como dueño (solo funciona una vez). */
export const claimFirstAdmin = async (user) => {
  const batch = writeBatch(db);
  batch.set(doc(db, 'admins', user.uid), { email: user.email, role: 'dueno', createdAt: serverTimestamp() });
  batch.set(doc(db, 'meta', 'setup'), { adminUid: user.uid, createdAt: serverTimestamp() });
  await batch.commit();
};

export const listAdmins = async () => {
  const snap = await getDocs(collection(db, 'admins'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data(), role: normalizeRole(d.data().role) }));
};

export const addAdminByEmail = async (email, role = 'admin') => {
  if (!ROLE_IDS.includes(role)) throw new Error('Rol no válido.');
  const snap = await getDocs(query(collection(db, 'users'), where('email', '==', email.trim().toLowerCase())));
  if (snap.empty) throw new Error('No hay una cuenta registrada con ese correo. Pídele que se registre primero.');
  const target = snap.docs[0];
  const existing = await getDoc(doc(db, 'admins', target.id));
  if (existing.exists()) throw new Error('Esa persona ya es parte del equipo. Cambia su rol en la lista.');
  await setDoc(doc(db, 'admins', target.id), { email: target.data().email, role, createdAt: serverTimestamp() });
};

export const setAdminRole = async (uid, role) => {
  if (!ROLE_IDS.includes(role)) throw new Error('Rol no válido.');
  await updateDoc(doc(db, 'admins', uid), { role, updatedAt: serverTimestamp() });
};

export const removeAdmin = (uid) => deleteDoc(doc(db, 'admins', uid));

export const listUsers = async () => {
  const snap = await getDocs(collection(db, 'users'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
};
