import { useCallback, useEffect, useRef, useState } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import { awaitingTeam } from '../services/claims';

const POLL_MS = 60_000;
const NOTIF_KEY = 'eark_admin_notifications';

const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window;

/**
 * Avisos del panel: cuenta pedidos por atender y reclamos abiertos cada minuto.
 * Si el usuario lo activa, muestra una notificación del navegador cuando llega algo nuevo
 * (solo mientras el panel esté abierto en alguna pestaña).
 */
export function useStaffAlerts(can) {
  const [counts, setCounts] = useState({ orders: 0, claims: 0 });
  const [enabled, setEnabled] = useState(() => {
    try { return notificationsSupported() && Notification.permission === 'granted' && localStorage.getItem(NOTIF_KEY) === '1'; } catch { return false; }
  });
  const seen = useRef(null);
  const canOrders = can('orders.view');
  const canClaims = can('claims.manage');

  const check = useCallback(async () => {
    try {
      const [ordersSnap, claimsSnap] = await Promise.all([
        canOrders ? getDocs(query(collection(db, 'orders'), where('status', 'in', ['pendiente', 'verificando']))) : null,
        canClaims ? getDocs(query(collection(db, 'claims'), where('status', 'in', ['abierto', 'en_revision']))) : null,
      ]);
      const orderIds = ordersSnap ? ordersSnap.docs.map((d) => `${d.id}:${d.data().status}`) : [];
      const claimDocs = claimsSnap ? claimsSnap.docs.map((d) => ({ id: d.id, ...d.data() })) : [];
      const claimIds = claimDocs.filter((c) => c.status === 'abierto' || awaitingTeam(c)).map((c) => `${c.id}:${c.history?.length}`);
      setCounts({ orders: orderIds.length, claims: claimIds.length });

      const current = new Set([...orderIds, ...claimIds]);
      if (seen.current && enabled) {
        const fresh = [...current].filter((k) => !seen.current.has(k));
        if (fresh.length) {
          const newOrders = fresh.filter((k) => orderIds.includes(k)).length;
          const newClaims = fresh.length - newOrders;
          const parts = [];
          if (newOrders) parts.push(`${newOrders} pedido(s) por atender`);
          if (newClaims) parts.push(`${newClaims} reclamo(s) con novedades`);
          new Notification('EARK · Panel', { body: parts.join(' y '), tag: 'eark-admin' });
        }
      }
      seen.current = current;
    } catch (e) {
      console.warn('[avisos] no se pudo revisar:', e?.message || e);
    }
  }, [canOrders, canClaims, enabled]);

  useEffect(() => {
    check();
    const t = setInterval(check, POLL_MS);
    const onFocus = () => check();
    window.addEventListener('focus', onFocus);
    return () => { clearInterval(t); window.removeEventListener('focus', onFocus); };
  }, [check]);

  const enable = async () => {
    if (!notificationsSupported()) return false;
    const perm = await Notification.requestPermission();
    const ok = perm === 'granted';
    try { localStorage.setItem(NOTIF_KEY, ok ? '1' : '0'); } catch { /* sin almacenamiento */ }
    setEnabled(ok);
    return ok;
  };
  const disable = () => {
    try { localStorage.setItem(NOTIF_KEY, '0'); } catch { /* sin almacenamiento */ }
    setEnabled(false);
  };

  return { counts, enabled, supported: notificationsSupported(), enable, disable, refresh: check };
}
