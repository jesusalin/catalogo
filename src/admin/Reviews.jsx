import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, RefreshCw, Trash2 } from 'lucide-react';
import { ErrorState, Spinner } from '../components/ui/Feedback';
import Pager from '../components/ui/Pager';
import { Stars } from '../components/ui/Stars';
import { useAsync } from '../hooks/useAsync';
import { usePaged } from '../hooks/usePaged';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { deleteReview, listAllReviews, replyReview, setReviewStatus } from '../services/reviews';
import { listAllProducts } from '../services/catalog';
import { formatDate } from '../lib/format';
import { friendlyError } from '../lib/errors';

export default function Reviews() {
  const { user, can } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(async () => {
    const [reviews, products] = await Promise.all([listAllReviews(), listAllProducts()]);
    return { reviews, names: new Map(products.map((p) => [p.id, p.name])) };
  }, []);
  const [filter, setFilter] = useState({ status: '', stars: '' });
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState(null);

  const list = useMemo(() => (data?.reviews ?? []).filter((r) => (!filter.status || r.status === filter.status)
    && (!filter.stars || r.rating === Number(filter.stars))), [data, filter]);
  const paged = usePaged(list, 20, JSON.stringify(filter));
  const avg = list.length ? list.reduce((s, r) => s + r.rating, 0) / list.length : 0;

  const act = async (id, fn, msg) => {
    setBusy(id);
    try {
      await fn();
      if (msg) toast.success(msg);
      await reload();
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      setBusy(null);
    }
  };

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  return (
    <>
      <div className="admin-head">
        <div>
          <h1>Reseñas <small className="muted">({data.reviews.length})</small></h1>
          {list.length > 0 && <p className="muted small"><Stars value={avg} /> {avg.toFixed(1)} promedio en esta vista</p>}
        </div>
        <button type="button" className="btn btn-outline" onClick={reload} disabled={loading}><RefreshCw size={16} className={loading ? 'spin' : ''} /> Actualizar</button>
      </div>
      <div className="panel toolbar">
        <select value={filter.status} onChange={(e) => setFilter((f) => ({ ...f, status: e.target.value }))} aria-label="Estado">
          <option value="">Publicadas y ocultas</option>
          <option value="publicada">Publicadas</option>
          <option value="oculta">Ocultas</option>
        </select>
        <select value={filter.stars} onChange={(e) => setFilter((f) => ({ ...f, stars: e.target.value }))} aria-label="Estrellas">
          <option value="">Todas las estrellas</option>
          {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} estrella(s)</option>)}
        </select>
      </div>

      {list.length === 0 && <div className="panel center muted">No hay reseñas con ese filtro. Los clientes pueden opinar cuando su pedido está <strong>Entregado</strong>.</div>}

      <div className="reviews-list">
        {paged.pageItems.map((r) => (
          <article key={r.id} className={`panel review ${busy === r.id ? 'busy' : ''}`}>
            <div className="row-between">
              <div>
                <Stars value={r.rating} />{' '}
                <Link to={`/producto/${r.productId}`} target="_blank"><strong>{data.names.get(r.productId) ?? r.productId}</strong></Link>
              </div>
              <span className={`status status-${r.status === 'publicada' ? 'success' : 'muted'}`}>{r.status === 'publicada' ? 'Publicada' : 'Oculta'}</span>
            </div>
            {r.comment ? <p>{r.comment}</p> : <p className="muted small">(sin comentario)</p>}
            <small className="muted">
              {r.name} · {formatDate(r.createdAt)} · pedido <Link to={`/admin/pedidos/${r.orderCode}`} className="mono">{r.orderCode}</Link>
            </small>
            {r.reply && <div className="review-reply"><strong>Tu respuesta:</strong> {r.reply}</div>}
            <div className="gap-row mt-2">
              <input
                value={drafts[r.id] ?? ''}
                onChange={(e) => setDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
                maxLength={500}
                placeholder={r.reply ? 'Editar respuesta pública' : 'Responder públicamente (opcional)'}
                style={{ flex: 1, minWidth: 200 }}
              />
              <button type="button" className="btn btn-outline btn-sm" disabled={busy === r.id || !(drafts[r.id] ?? '').trim()}
                onClick={() => act(r.id, () => replyReview(r.id, drafts[r.id], user?.email).then(() => setDrafts((d) => ({ ...d, [r.id]: '' }))), 'Respuesta publicada.')}>
                Responder
              </button>
              {r.status === 'publicada' ? (
                <button type="button" className="btn btn-outline btn-sm" disabled={busy === r.id} onClick={() => act(r.id, () => setReviewStatus(r.id, 'oculta'), 'Reseña oculta.')}><EyeOff size={14} /> Ocultar</button>
              ) : (
                <button type="button" className="btn btn-outline btn-sm" disabled={busy === r.id} onClick={() => act(r.id, () => setReviewStatus(r.id, 'publicada'), 'Reseña publicada.')}><Eye size={14} /> Publicar</button>
              )}
              {can('catalog.manage') && (
                <button type="button" className="icon-btn danger" disabled={busy === r.id} aria-label="Eliminar"
                  onClick={() => window.confirm('¿Eliminar esta reseña para siempre? Mejor ocúltala si solo quieres que no se vea.') && act(r.id, () => deleteReview(r.id), 'Reseña eliminada.')}>
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
      <Pager {...paged} />
    </>
  );
}
