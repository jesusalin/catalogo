import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { ErrorState, Spinner } from '../components/ui/Feedback';
import { useAsync } from '../hooks/useAsync';
import { CLAIM_STATUS, awaitingTeam, claimStatusLabel, claimStatusTone, claimTypeLabel, listClaimsFull } from '../services/claims';
import Pager from '../components/ui/Pager';
import { usePaged } from '../hooks/usePaged';
import { formatDateTime } from '../lib/format';

export default function Claims() {
  const [params, setParams] = useSearchParams();
  const estado = params.get('estado') || '';
  const [q, setQ] = useState('');
  const { data: claims, loading, error, reload } = useAsync(() => listClaimsFull(), []);

  const counts = useMemo(() => (claims ?? []).reduce((acc, c) => ({ ...acc, [c.status]: (acc[c.status] || 0) + 1 }), {}), [claims]);
  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (claims ?? []).filter((c) => (!estado || c.status === estado)
      && (!term || [c.orderCode, c.customer?.name, c.customer?.email, c.customer?.phone].some((v) => v?.toLowerCase().includes(term))));
  }, [claims, estado, q]);
  const paged = usePaged(list, 25, `${estado}|${q}`);

  if (loading && !claims) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  return (
    <>
      <div className="admin-head">
        <h1>Reclamos <small className="muted">({claims.length})</small></h1>
        <button type="button" className="btn btn-outline" onClick={reload} disabled={loading}><RefreshCw size={16} className={loading ? 'spin' : ''} /> Actualizar</button>
      </div>
      <div className="status-tabs">
        <button type="button" className={!estado ? 'active' : ''} onClick={() => setParams({})}>Todos ({claims.length})</button>
        {Object.keys(CLAIM_STATUS).map((s) => (
          <button key={s} type="button" className={estado === s ? 'active' : ''} onClick={() => setParams({ estado: s })}>
            {claimStatusLabel(s)} ({counts[s] || 0})
          </button>
        ))}
      </div>
      <div className="panel toolbar">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por código de pedido, cliente, correo o celular" aria-label="Buscar" />
      </div>
      <div className="panel p-0">
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Pedido</th><th>Fecha</th><th>Cliente</th><th>Problema</th><th>Atiende</th><th>Estado</th><th /></tr></thead>
            <tbody>
              {paged.pageItems.map((c) => (
                <tr key={c.id}>
                  <td><Link to={`/admin/reclamos/${c.id}`} className="mono">{c.orderCode}</Link></td>
                  <td className="small">{formatDateTime(c.createdAt)}</td>
                  <td>{c.customer?.name}<br /><small className="muted">{c.customer?.phone}</small></td>
                  <td className="small">{claimTypeLabel(c.type)}{awaitingTeam(c) && <><br /><span className="status status-warning">Cliente respondió</span></>}</td>
                  <td className="small">{c.assignedTo || '—'}</td>
                  <td><span className={`status status-${claimStatusTone(c.status)}`}>{claimStatusLabel(c.status)}</span></td>
                  <td><Link to={`/admin/reclamos/${c.id}`} className="btn btn-outline btn-sm">Atender</Link></td>
                </tr>
              ))}
              {list.length === 0 && <tr><td colSpan={7} className="center muted pad">No hay reclamos con ese filtro.</td></tr>}
            </tbody>
          </table>
        </div>
        <Pager {...paged} />
      </div>
    </>
  );
}
