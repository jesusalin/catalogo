import { useState } from 'react';
import { LifeBuoy } from 'lucide-react';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../context/ToastContext';
import {
  CLAIMABLE_ORDER_STATUSES, CLAIM_TYPES, claimStatusLabel, claimStatusTone, claimTypeLabel, createClaim, getClaim,
} from '../../services/claims';
import { formatDateTime } from '../../lib/format';
import { friendlyError } from '../../lib/errors';

/** Página del pedido: el cliente reporta un problema (no llegó, llegó mal…) y ve la respuesta del equipo. */
export default function ClaimBox({ order }) {
  const toast = useToast();
  const { data: claim, loading, reload } = useAsync(() => getClaim(order.code), [order.code]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ type: '', description: '', photoUrl: '' });
  const [sending, setSending] = useState(false);

  if (!CLAIMABLE_ORDER_STATUSES.includes(order.status) && !claim) return null;
  if (loading) return null;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      await createClaim(order, form);
      toast.success('Recibimos tu reclamo. Te responderemos lo antes posible.');
      setOpen(false);
      await reload();
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setSending(false);
    }
  };

  if (claim) {
    return (
      <div className="panel" id="reclamo">
        <div className="row-between">
          <h3><LifeBuoy size={18} /> Tu reclamo</h3>
          <span className={`status status-${claimStatusTone(claim.status)}`}>{claimStatusLabel(claim.status)}</span>
        </div>
        <p><strong>{claimTypeLabel(claim.type)}</strong></p>
        <p className="muted">{claim.description}</p>
        <h4 className="mt-2">Seguimiento</h4>
        <ul className="history">
          {[...claim.history].reverse().map((h, i) => (
            <li key={i}>
              <span className={`status status-${claimStatusTone(h.status)}`}>{claimStatusLabel(h.status)}</span>
              <small className="muted">{formatDateTime(h.at)}</small>
              {h.note && <p>{h.note}</p>}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="panel" id="reclamo">
      <div className="row-between">
        <div>
          <h3><LifeBuoy size={18} /> ¿Algún problema con tu pedido?</h3>
          <p className="muted small">Si aún no llega, llegó dañado o no es lo que pediste, cuéntanos.</p>
        </div>
        {!open && <button type="button" className="btn btn-outline" onClick={() => setOpen(true)}>Reportar un problema</button>}
      </div>
      {open && (
        <form onSubmit={submit} className="mt-2">
          <label className="field">
            <span>¿Qué pasó?</span>
            <select value={form.type} onChange={set('type')} required>
              <option value="" disabled>Elige una opción</option>
              {CLAIM_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Detalle</span>
            <textarea rows={4} value={form.description} onChange={set('description')} minLength={10} maxLength={1000} required placeholder="Ej.: La polera llegó con una costura rota en la manga." />
          </label>
          <label className="field">
            <span>Enlace a una foto (opcional)</span>
            <input type="url" value={form.photoUrl} onChange={set('photoUrl')} maxLength={500} placeholder="https://..." />
          </label>
          <div className="gap-row">
            <button type="submit" className="btn btn-dark" disabled={sending}>{sending ? 'Enviando...' : 'Enviar reclamo'}</button>
            <button type="button" className="btn btn-outline" onClick={() => setOpen(false)} disabled={sending}>Cancelar</button>
          </div>
        </form>
      )}
    </div>
  );
}
