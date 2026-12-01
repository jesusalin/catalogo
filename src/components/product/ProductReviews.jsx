import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquareQuote } from 'lucide-react';
import { Stars, StarInput } from '../ui/Stars';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { useScrollToHash } from '../../hooks/useScrollToHash';
import { createReview, reviewableOrders, summarize } from '../../services/reviews';
import { formatDate } from '../../lib/format';
import { friendlyError } from '../../lib/errors';

/** Sección de reseñas del producto + formulario para quien ya recibió la prenda. */
export default function ProductReviews({ product, reviews, onChanged }) {
  const { user, profile } = useAuth();
  const toast = useToast();
  const { data: pending, reload } = useAsync(
    () => (user ? reviewableOrders(user.uid, product.id) : Promise.resolve([])),
    [user?.uid, product.id],
  );
  const [form, setForm] = useState({ rating: 0, comment: '' });
  const [busy, setBusy] = useState(false);
  useScrollToHash('resenas', pending !== null);
  const summary = summarize(reviews);
  const target = pending?.[0];

  const submit = async (e) => {
    e.preventDefault();
    if (!form.rating) { toast.error('Elige de 1 a 5 estrellas.'); return; }
    setBusy(true);
    try {
      await createReview({
        user, profileName: profile?.name, productId: product.id, orderCode: target.orderCode, size: target.size,
        rating: form.rating, comment: form.comment,
      });
      toast.success('¡Gracias por tu reseña! ⭐');
      setForm({ rating: 0, comment: '' });
      await Promise.all([reload(), onChanged?.()]);
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="section-sm" id="resenas">
      <div className="container">
        <div className="reviews">
          <div className="reviews-summary panel">
            <h2>Reseñas</h2>
            {summary.count ? (
              <>
                <div className="reviews-avg"><strong>{summary.avg.toFixed(1)}</strong><Stars value={summary.avg} size={20} /></div>
                <p className="muted small">{summary.count} reseña(s) de clientes que recibieron esta prenda</p>
                <ul className="reviews-dist">
                  {summary.dist.map((d) => (
                    <li key={d.stars}>
                      <span>{d.stars}★</span>
                      <div className="hbar-track"><div className="hbar-fill" style={{ width: `${(d.count / summary.count) * 100}%` }} /></div>
                      <span className="muted">{d.count}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="muted">Aún no hay reseñas. Solo pueden opinar clientes que ya recibieron esta prenda.</p>
            )}

            {target ? (
              <form onSubmit={submit} className="mt-2">
                <h4>Califica tu compra</h4>
                <p className="muted small">Pedido {target.orderCode}{target.size ? ` · talla ${target.size}` : ''}</p>
                <StarInput value={form.rating} onChange={(rating) => setForm((f) => ({ ...f, rating }))} />
                <label className="field mt-2">
                  <span>Comentario (opcional)</span>
                  <textarea rows={3} maxLength={500} value={form.comment} onChange={(e) => setForm((f) => ({ ...f, comment: e.target.value }))} placeholder="¿Qué tal la calidad, la talla, el envío?" />
                </label>
                <button type="submit" className="btn btn-dark btn-block" disabled={busy}>{busy ? 'Publicando...' : 'Publicar reseña'}</button>
              </form>
            ) : !user && (
              <p className="small mt-2"><Link to="/login">Inicia sesión</Link> para calificar tus compras entregadas.</p>
            )}
          </div>

          <div className="reviews-list">
            {reviews.map((r) => (
              <article key={r.id} className="panel review">
                <div className="row-between">
                  <Stars value={r.rating} />
                  <small className="muted">{formatDate(r.createdAt)}</small>
                </div>
                {r.comment && <p>{r.comment}</p>}
                <small className="muted">{r.name}{r.size ? ` · compró talla ${r.size}` : ''} · ✔ Compra verificada</small>
                {r.reply && (
                  <div className="review-reply">
                    <MessageSquareQuote size={16} /> <strong>Respuesta de la tienda:</strong> {r.reply}
                  </div>
                )}
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
