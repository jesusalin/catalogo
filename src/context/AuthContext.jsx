import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../firebaseConfig';
import { ensureProfile, getStaff } from '../services/auth';
import { can as canRole } from '../lib/roles';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [role, setRole] = useState(null); // null = cliente; 'dueno' | 'admin' | 'vendedor' | 'soporte' = equipo
  const [loading, setLoading] = useState(true);

  const loadExtras = useCallback(async (u) => {
    if (!u) {
      setProfile(null);
      setRole(null);
      return;
    }
    const [p, staff] = await Promise.all([
      ensureProfile(u).catch(() => null),
      getStaff(u.uid),
    ]);
    setProfile(p);
    setRole(staff?.role ?? null);
  }, []);

  useEffect(() => onAuthStateChanged(auth, async (u) => {
    setLoading(true);
    setUser(u);
    await loadExtras(u);
    setLoading(false);
  }), [loadExtras]);

  const refresh = useCallback(() => loadExtras(auth.currentUser), [loadExtras]);

  // isAdmin = pertenece al equipo (cualquier rol). can('permiso') decide qué puede hacer.
  const value = useMemo(() => ({
    user,
    profile,
    role,
    isAdmin: Boolean(role),
    can: (permission) => canRole(role, permission),
    loading,
    refresh,
  }), [user, profile, role, loading, refresh]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
