import { useMemo, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { ErrorState, Spinner } from '../components/ui/Feedback';
import { useAsync } from '../hooks/useAsync';
import { listAllOrdersFull } from '../services/orders';
import { claimStatusLabel, claimTypeLabel, listClaimsFull } from '../services/claims';
import { RANGES, buildClaimsReport, buildSalesReport, formatHours, percent } from '../lib/reports';
import { downloadCsv, csvMoney } from '../lib/csv';
import { formatDateTime, moneyCents, toDate } from '../lib/format';
import { paymentLabel, statusLabel } from '../lib/orderStatus';

/** Columnas de una serie temporal (un solo color: es magnitud). Las etiquetas se espacian si hay muchas. */
function TimeChart({ series, unit }) {
  const max = Math.max(...series.map((s) => s.total), 1);
  const every = Math.ceil(series.length / 15);
  return (
    <>
      <div className="chart" role="img" aria-label={`Ventas por ${unit}`}>
        {series.map((s, i) => (
          <div key={s.id} className="chart-col" title={`${s.label}: ${moneyCents(s.total)} · ${s.count} pedido(s)`}>
            <div className="chart-bar" style={{ height: `${(s.total / max) * 100}%` }} />
            <small>{i % every === 0 ? s.label : ''}</small>
          </div>
        ))}
      </div>
      <details className="mt-2">
        <summary className="small">Ver como tabla</summary>
        <table className="table small">
          <thead><tr><th>{unit === 'día' ? 'Día' : 'Mes'}</th><th>Pedidos</th><th>Ventas</th></tr></thead>
          <tbody>{series.map((s) => <tr key={s.id}><td>{s.label}</td><td>{s.count}</td><td>{moneyCents(s.total)}</td></tr>)}</tbody>
        </table>
      </details>
    </>
  );
}

/** Ranking con barras horizontales. value() da el número de la barra; text() lo que se lee al lado. */
function HBarList({ rows, value, label, text, empty = 'Sin datos en este periodo.', max: limit = 8 }) {
  if (!rows.length) return <p className="muted small">{empty}</p>;
  const shown = rows.slice(0, limit);
  const max = Math.max(...shown.map(value), 1);
  return (
    <ul className="hbar-list">
      {shown.map((r) => (
        <li key={r.key} title={`${label(r)}: ${text(r)}`}>
          <div className="hbar-head"><span>{label(r)}</span><strong>{text(r)}</strong></div>
          <div className="hbar-track"><div className="hbar-fill" style={{ width: `${(value(r) / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

const stamp = () => new Date().toISOString().slice(0, 10);

export default function Reports() {
  const [range, setRange] = useState('30');
  const { data, loading, error, reload } = useAsync(async () => {
    const [orders, claims] = await Promise.all([listAllOrdersFull(5000), listClaimsFull(5000)]);
    return { orders, claims };
  }, []);

  const days = RANGES.find((r) => r.id === range)?.days ?? null;
  const report = useMemo(() => {
    if (!data) return null;
    const sales = buildSalesReport(data.orders, days);
    const claims = buildClaimsReport(data.claims, sales.orders, days);
    return { sales, claims };
  }, [data, days]);

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const { sales, claims } = report;
  const rangeLabel = RANGES.find((r) => r.id === range)?.label ?? '';

  const exportOrders = () => downloadCsv(`pedidos-${range}-${stamp()}`,
    ['Código', 'Fecha', 'Estado', 'Cliente', 'Correo', 'Celular', 'Distrito', 'Pago', 'N° operación', 'Prendas', 'Subtotal', 'Delivery', 'Total'],
    sales.orders.map((o) => [o.code, formatDateTime(o.createdAt), statusLabel(o.status), o.customer?.name, o.customer?.email, o.customer?.phone,
      o.shipping?.district, paymentLabel(o.paymentMethod), o.operationNumber, o.itemsCount, csvMoney(o.subtotalCents), csvMoney(o.shipping?.costCents ?? 0), csvMoney(o.totalCents)]));

  const exportItems = () => downloadCsv(`detalle-prendas-${range}-${stamp()}`,
    ['Código', 'Fecha', 'Estado', 'Producto', 'Talla', 'Color', 'Cantidad', 'Precio unitario', 'Importe'],
    sales.orders.flatMap((o) => o.items.map((i) => [o.code, formatDateTime(o.createdAt), statusLabel(o.status), i.name, i.size, i.color,
      i.qty, csvMoney(i.priceCents), csvMoney(i.priceCents * i.qty)])));

  const exportProducts = () => downloadCsv(`productos-vendidos-${range}-${stamp()}`,
    ['Producto', 'Unidades', 'Ventas'],
    sales.topProducts.map((p) => [p.name, p.qty, csvMoney(p.total)]));

  const exportClaims = () => downloadCsv(`reclamos-${range}-${stamp()}`,
    ['Pedido', 'Fecha', 'Tipo', 'Estado', 'Cliente', 'Celular', 'Atendido por', 'Mensajes', 'Descripción'],
    claims.claims.map((c) => [c.orderCode, formatDateTime(c.createdAt), claimTypeLabel(c.type), claimStatusLabel(c.status),
      c.customer?.name, c.customer?.phone, c.assignedTo, c.history?.length, c.description]));

  const kpis = [
    { label: 'Ventas', value: moneyCents(sales.revenue), hint: `${sales.salesCount} pedido(s) confirmados` },
    { label: 'Ticket promedio', value: moneyCents(sales.avgTicket), hint: 'por pedido confirmado' },
    { label: 'Prendas vendidas', value: sales.units, hint: `${sales.ordersCount} pedido(s) en total` },
    { label: 'Cancelados', value: percent(sales.cancelRate), hint: `${sales.statusCounts.cancelado || 0} pedido(s)` },
    { label: 'Reclamos', value: claims.total, hint: `${claims.open} sin cerrar · ${percent(claims.claimRate)} de las ventas` },
    { label: 'Primera respuesta', value: formatHours(claims.avgFirstResponseHours), hint: 'tiempo promedio a reclamos' },
    { label: 'Resolución', value: formatHours(claims.avgResolutionHours), hint: 'hasta resolver o rechazar' },
  ];

  const lastOrder = sales.orders.map((o) => toDate(o.createdAt)).filter(Boolean).sort((a, b) => b - a)[0];

  return (
    <>
      <div className="admin-head">
        <div>
          <h1>Reportes</h1>
          <p className="muted small">{rangeLabel} · Ventas = pedidos confirmados, en camino o entregados{lastOrder ? ` · último pedido ${formatDateTime(lastOrder)}` : ''}</p>
        </div>
        <button type="button" className="btn btn-outline" onClick={reload} disabled={loading}><RefreshCw size={16} className={loading ? 'spin' : ''} /> Actualizar</button>
      </div>

      <div className="status-tabs">
        {RANGES.map((r) => (
          <button key={r.id} type="button" className={range === r.id ? 'active' : ''} onClick={() => setRange(r.id)}>{r.label}</button>
        ))}
      </div>

      <div className="report-kpis">
        {kpis.map((k) => (
          <div key={k.label} className="panel report-kpi">
            <span className="muted small">{k.label}</span>
            <strong>{k.value}</strong>
            <small className="muted">{k.hint}</small>
          </div>
        ))}
      </div>

      <div className="panel">
        <div className="row-between">
          <h3>Ventas por {sales.seriesUnit}</h3>
          <span className="muted small">Total {moneyCents(sales.revenue)}</span>
        </div>
        <TimeChart series={sales.series} unit={sales.seriesUnit} />
      </div>

      <div className="admin-grid">
        <div className="panel">
          <div className="row-between"><h3>Productos más vendidos</h3><button type="button" className="btn btn-outline btn-sm" onClick={exportProducts}><Download size={14} /> Excel</button></div>
          <HBarList rows={sales.topProducts} value={(r) => r.qty} label={(r) => r.name} text={(r) => `${r.qty} u · ${moneyCents(r.total)}`} />
        </div>
        <div className="panel">
          <h3>Tallas más vendidas</h3>
          <HBarList rows={sales.bySize} value={(r) => r.qty} label={(r) => r.name} text={(r) => `${r.qty} u`} />
        </div>
        <div className="panel">
          <h3>Ventas por método de pago</h3>
          <HBarList rows={sales.byPayment} value={(r) => r.total} label={(r) => paymentLabel(r.key)} text={(r) => `${moneyCents(r.total)} · ${r.count} pedido(s)`} />
        </div>
        <div className="panel">
          <h3>Ventas por distrito</h3>
          <HBarList rows={sales.byDistrict} value={(r) => r.total} label={(r) => r.name} text={(r) => `${moneyCents(r.total)} · ${r.count}`} />
        </div>
        <div className="panel">
          <h3>Reclamos por tipo</h3>
          <HBarList rows={claims.byType} value={(r) => r.count} label={(r) => claimTypeLabel(r.key)} text={(r) => `${r.count}`} empty="Sin reclamos en este periodo 🎉" />
        </div>
        <div className="panel">
          <h3>Reclamos por estado</h3>
          <HBarList rows={claims.byStatus} value={(r) => r.count} label={(r) => claimStatusLabel(r.key)} text={(r) => `${r.count}`} empty="Sin reclamos en este periodo." />
        </div>
      </div>

      <div className="panel">
        <h3>Exportar a Excel</h3>
        <p className="muted small">Archivos .csv del periodo elegido ({rangeLabel.toLowerCase()}). Se abren directo en Excel con tildes y montos correctos.</p>
        <div className="gap-row">
          <button type="button" className="btn btn-dark btn-sm" onClick={exportOrders}><Download size={14} /> Pedidos ({sales.orders.length})</button>
          <button type="button" className="btn btn-outline btn-sm" onClick={exportItems}><Download size={14} /> Detalle de prendas</button>
          <button type="button" className="btn btn-outline btn-sm" onClick={exportProducts}><Download size={14} /> Productos vendidos</button>
          <button type="button" className="btn btn-outline btn-sm" onClick={exportClaims}><Download size={14} /> Reclamos ({claims.total})</button>
        </div>
      </div>
    </>
  );
}
