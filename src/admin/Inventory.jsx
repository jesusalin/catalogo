import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, PackagePlus, RefreshCw } from 'lucide-react';
import { ErrorState, Spinner } from '../components/ui/Feedback';
import Pager from '../components/ui/Pager';
import { useAsync } from '../hooks/useAsync';
import { usePaged } from '../hooks/usePaged';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { listAllProducts } from '../services/catalog';
import { MOVEMENT_TYPES, listMovements, movementLabel, movementTone, registerMovement } from '../services/inventory';
import { RANGES, inRange } from '../lib/reports';
import { downloadCsv } from '../lib/csv';
import { formatDateTime } from '../lib/format';
import { friendlyError } from '../lib/errors';

const EMPTY = { productId: '', size: '', kind: 'entrada', qty: '', reason: '' };

export default function Inventory() {
  const { can } = useAuth();
  const toast = useToast();
  const canManage = can('inventory.manage');
  const { data, loading, error, reload } = useAsync(async () => {
    const [movements, products] = await Promise.all([listMovements(), listAllProducts()]);
    return { movements, products: [...products].sort((a, b) => a.name.localeCompare(b.name)) };
  }, []);

  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [filters, setFilters] = useState({ productId: '', type: '', range: '30' });

  const product = data?.products.find((p) => p.id === form.productId);
  const current = product && form.size ? Number(product.stock?.[form.size] ?? 0) : null;
  const preview = current == null || form.qty === '' ? null
    : form.kind === 'entrada' ? current + Number(form.qty)
      : form.kind === 'salida' ? current - Number(form.qty) : Number(form.qty);

  const list = useMemo(() => {
    const days = RANGES.find((r) => r.id === filters.range)?.days ?? null;
    return (data?.movements ?? []).filter((m) => (!filters.productId || m.productId === filters.productId)
      && (!filters.type || m.type === filters.type)
      && inRange(m.createdAt, days));
  }, [data, filters]);
  const paged = usePaged(list, 30, JSON.stringify(filters));

  const totals = useMemo(() => list.reduce((acc, m) => {
    if (m.delta > 0) acc.in += m.delta; else acc.out += -m.delta;
    return acc;
  }, { in: 0, out: 0 }), [list]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value, ...(k === 'productId' ? { size: '' } : {}) }));
  const setFilter = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await registerMovement(form);
      toast.success('Movimiento registrado y stock actualizado.');
      setForm((f) => ({ ...EMPTY, productId: f.productId }));
      await reload();
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => downloadCsv(`kardex-${filters.range}-${new Date().toISOString().slice(0, 10)}`,
    ['Fecha', 'Producto', 'Talla', 'Tipo', 'Cantidad', 'Stock antes', 'Stock después', 'Motivo', 'Pedido', 'Usuario'],
    list.map((m) => [formatDateTime(m.createdAt), m.productName, m.size, movementLabel(m.type), m.delta, m.before, m.after, m.reason, m.orderCode, m.byEmail]));

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  return (
    <>
      <div className="admin-head">
        <div>
          <h1>Inventario (kardex)</h1>
          <p className="muted small">Cada cambio de stock queda registrado con fecha, motivo y usuario. Los movimientos no se pueden editar ni borrar.</p>
        </div>
        <button type="button" className="btn btn-outline" onClick={reload} disabled={loading}><RefreshCw size={16} className={loading ? 'spin' : ''} /> Actualizar</button>
      </div>

      {canManage && (
        <form className="panel" onSubmit={submit}>
          <h3><PackagePlus size={18} /> Registrar movimiento</h3>
          <div className="inv-form">
            <label className="field">
              <span>Producto</span>
              <select value={form.productId} onChange={set('productId')} required>
                <option value="" disabled>Elige un producto</option>
                {data.products.map((p) => <option key={p.id} value={p.id}>{p.name}{p.active ? '' : ' (oculto)'}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Talla</span>
              <select value={form.size} onChange={set('size')} required disabled={!product}>
                <option value="" disabled>Talla</option>
                {Object.entries(product?.stock || {}).map(([s, n]) => <option key={s} value={s}>{s} (hay {n})</option>)}
              </select>
            </label>
            <label className="field">
              <span>Tipo</span>
              <select value={form.kind} onChange={set('kind')}>
                {['entrada', 'salida', 'ajuste'].map((k) => <option key={k} value={k}>{MOVEMENT_TYPES[k].label} · {MOVEMENT_TYPES[k].hint}</option>)}
              </select>
            </label>
            <label className="field">
              <span>{form.kind === 'ajuste' ? 'Cantidad real contada' : 'Cantidad'}</span>
              <input type="number" min={0} step={1} value={form.qty} onChange={set('qty')} required />
            </label>
            <label className="field inv-reason">
              <span>Motivo</span>
              <input value={form.reason} onChange={set('reason')} maxLength={200} required placeholder="Ej.: Llegó pedido del proveedor" />
            </label>
          </div>
          <div className="row-between">
            <span className="muted small">
              {preview != null && <>Stock de talla {form.size}: <strong>{current}</strong> → <strong className={preview < 0 ? 'text-danger' : ''}>{preview}</strong></>}
            </span>
            <button type="submit" className="btn btn-gold" disabled={busy || (preview != null && preview < 0)}>{busy ? 'Guardando...' : 'Registrar'}</button>
          </div>
        </form>
      )}

      <div className="panel toolbar">
        <select value={filters.productId} onChange={setFilter('productId')} aria-label="Producto">
          <option value="">Todos los productos</option>
          {data.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select value={filters.type} onChange={setFilter('type')} aria-label="Tipo">
          <option value="">Todos los tipos</option>
          {Object.keys(MOVEMENT_TYPES).map((t) => <option key={t} value={t}>{movementLabel(t)}</option>)}
        </select>
        <select value={filters.range} onChange={setFilter('range')} aria-label="Periodo">
          {RANGES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
        </select>
        <button type="button" className="btn btn-outline btn-sm" onClick={exportCsv}><Download size={14} /> Excel</button>
      </div>

      <p className="muted small">{list.length} movimiento(s) · <strong>+{totals.in}</strong> entradas · <strong>−{totals.out}</strong> salidas</p>

      <div className="panel p-0">
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Fecha</th><th>Producto</th><th>Talla</th><th>Tipo</th><th className="right">Cant.</th><th className="right">Antes → Después</th><th>Motivo</th><th>Usuario</th></tr></thead>
            <tbody>
              {paged.pageItems.map((m) => (
                <tr key={m.id}>
                  <td className="small nowrap">{formatDateTime(m.createdAt)}</td>
                  <td>{m.productName}</td>
                  <td>{m.size}</td>
                  <td><span className={`status status-${movementTone(m.type)}`}>{movementLabel(m.type)}</span></td>
                  <td className="right"><strong>{m.delta > 0 ? `+${m.delta}` : m.delta}</strong></td>
                  <td className="right small">{m.before} → {m.after}</td>
                  <td className="small">{m.reason || '—'}{m.orderCode && <> · <Link to={`/admin/pedidos/${m.orderCode}`} className="mono">{m.orderCode}</Link></>}</td>
                  <td className="small muted">{m.byEmail || '—'}</td>
                </tr>
              ))}
              {list.length === 0 && <tr><td colSpan={8} className="center muted pad">No hay movimientos con ese filtro. Se registran al confirmar o cancelar pedidos, al editar el stock de un producto o desde el formulario de arriba.</td></tr>}
            </tbody>
          </table>
        </div>
        <Pager {...paged} />
      </div>
    </>
  );
}
