import { SALE_STATUSES } from './orderStatus';
import { toDate } from './format';

/*
 * Cálculos de los reportes (funciones puras: se pueden probar sin Firebase).
 */

export const RANGES = [
  { id: '7', label: 'Últimos 7 días', days: 7 },
  { id: '30', label: 'Últimos 30 días', days: 30 },
  { id: '90', label: 'Últimos 90 días', days: 90 },
  { id: '365', label: 'Último año', days: 365 },
  { id: 'all', label: 'Todo', days: null },
];

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const pad = (n) => String(n).padStart(2, '0');
export const dayId = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const monthId = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export const inRange = (value, days, now = new Date()) => {
  const d = toDate(value);
  if (!d) return false;
  if (!days) return true;
  const from = startOfDay(now);
  from.setDate(from.getDate() - (days - 1));
  return d >= from;
};

/** Suma por clave y ordena de mayor a menor. */
const rank = (entries) => [...entries.values()].sort((a, b) => b.total - a.total || b.count - a.count);

export function buildSalesReport(allOrders, days, now = new Date()) {
  const orders = allOrders.filter((o) => inRange(o.createdAt, days, now));
  const sales = orders.filter((o) => SALE_STATUSES.includes(o.status));
  const cancelled = orders.filter((o) => o.status === 'cancelado');
  const revenue = sales.reduce((s, o) => s + o.totalCents, 0);
  const units = sales.reduce((s, o) => s + o.itemsCount, 0);

  // Serie temporal: por día hasta 31 días, por mes si el rango es mayor.
  const byDay = days && days <= 31;
  const buckets = new Map();
  if (byDay) {
    for (let i = days - 1; i >= 0; i--) {
      const d = startOfDay(now);
      d.setDate(d.getDate() - i);
      buckets.set(dayId(d), { id: dayId(d), label: `${d.getDate()}/${d.getMonth() + 1}`, total: 0, count: 0 });
    }
  } else {
    const dates = sales.map((o) => toDate(o.createdAt)).filter(Boolean);
    const first = days ? (() => { const d = startOfDay(now); d.setDate(d.getDate() - (days - 1)); return d; })()
      : (dates.length ? new Date(Math.min(...dates)) : now);
    const cur = new Date(first.getFullYear(), first.getMonth(), 1);
    while (cur <= now) {
      buckets.set(monthId(cur), { id: monthId(cur), label: `${MONTHS[cur.getMonth()]} ${String(cur.getFullYear()).slice(2)}`, total: 0, count: 0 });
      cur.setMonth(cur.getMonth() + 1);
    }
  }
  sales.forEach((o) => {
    const d = toDate(o.createdAt);
    const b = buckets.get(byDay ? dayId(d) : monthId(d));
    if (b) { b.total += o.totalCents; b.count += 1; }
  });

  const products = new Map();
  const payments = new Map();
  const districts = new Map();
  const sizes = new Map();
  sales.forEach((o) => {
    o.items.forEach((i) => {
      const p = products.get(i.productId) ?? { key: i.productId, name: i.name, qty: 0, total: 0, count: 0 };
      p.qty += i.qty; p.total += i.qty * i.priceCents; p.count += 1;
      products.set(i.productId, p);
      const z = sizes.get(i.size) ?? { key: i.size, name: `Talla ${i.size}`, qty: 0, total: 0, count: 0 };
      z.qty += i.qty; z.total += i.qty * i.priceCents; z.count += 1;
      sizes.set(i.size, z);
    });
    const m = payments.get(o.paymentMethod) ?? { key: o.paymentMethod, total: 0, count: 0 };
    m.total += o.totalCents; m.count += 1;
    payments.set(o.paymentMethod, m);
    const district = o.shipping?.district || '—';
    const dd = districts.get(district) ?? { key: district, name: district, total: 0, count: 0 };
    dd.total += o.totalCents; dd.count += 1;
    districts.set(district, dd);
  });

  const statusCounts = orders.reduce((acc, o) => ({ ...acc, [o.status]: (acc[o.status] || 0) + 1 }), {});

  return {
    orders,
    sales,
    revenue,
    units,
    ordersCount: orders.length,
    salesCount: sales.length,
    avgTicket: sales.length ? Math.round(revenue / sales.length) : 0,
    cancelRate: orders.length ? cancelled.length / orders.length : 0,
    series: [...buckets.values()],
    seriesUnit: byDay ? 'día' : 'mes',
    topProducts: [...products.values()].sort((a, b) => b.qty - a.qty || b.total - a.total),
    bySize: [...sizes.values()].sort((a, b) => b.qty - a.qty),
    byPayment: rank(payments),
    byDistrict: rank(districts),
    statusCounts,
  };
}

const HOUR = 3600 * 1000;

export function buildClaimsReport(allClaims, ordersInRange, days, now = new Date()) {
  const claims = allClaims.filter((c) => inRange(c.createdAt, days, now));
  const byType = new Map();
  const byStatus = new Map();
  const resolutionHours = [];
  const firstResponseHours = [];
  claims.forEach((c) => {
    const t = byType.get(c.type) ?? { key: c.type, count: 0, total: 0 };
    t.count += 1; byType.set(c.type, t);
    const s = byStatus.get(c.status) ?? { key: c.status, count: 0, total: 0 };
    s.count += 1; byStatus.set(c.status, s);
    const created = toDate(c.createdAt)?.getTime() ?? c.history?.[0]?.at;
    const firstTeam = c.history?.find((h, i) => i > 0 && h.by !== 'cliente');
    if (firstTeam && created) firstResponseHours.push((firstTeam.at - created) / HOUR);
    const closed = c.history?.find((h) => h.status === 'resuelto' || h.status === 'rechazado');
    if (closed && created) resolutionHours.push((closed.at - created) / HOUR);
  });
  const avg = (arr) => (arr.length ? arr.reduce((s, x) => s + x, 0) / arr.length : null);
  const claimed = new Set(claims.map((c) => c.id ?? c.orderCode));
  const delivered = ordersInRange.filter((o) => SALE_STATUSES.includes(o.status));
  return {
    claims,
    total: claims.length,
    open: claims.filter((c) => c.status === 'abierto' || c.status === 'en_revision').length,
    byType: [...byType.values()].sort((a, b) => b.count - a.count),
    byStatus: [...byStatus.values()].sort((a, b) => b.count - a.count),
    avgFirstResponseHours: avg(firstResponseHours),
    avgResolutionHours: avg(resolutionHours),
    claimRate: delivered.length ? delivered.filter((o) => claimed.has(o.code)).length / delivered.length : 0,
  };
}

export const formatHours = (h) => {
  if (h == null) return '—';
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} min`;
  if (h < 48) return `${h.toFixed(1).replace('.', ',')} h`;
  return `${(h / 24).toFixed(1).replace('.', ',')} días`;
};

export const percent = (x) => `${(x * 100).toFixed(1).replace('.', ',')} %`;
