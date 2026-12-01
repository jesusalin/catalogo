import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, MessageCircle } from 'lucide-react';
import OrderSummary from '../components/order/OrderSummary';
import { ErrorState, Spinner } from '../components/ui/Feedback';
import { useAsync } from '../hooks/useAsync';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getOrderFull } from '../services/orders';
import {
  CLAIM_STATUS, awaitingTeam, claimStatusLabel, claimStatusTone, claimTypeLabel, getClaimFull, updateClaimStatus,
} from '../services/claims';
import { formatDateTime } from '../lib/format';
import { statusLabel, statusTone } from '../lib/orderStatus';
import { waToCustomer } from '../lib/whatsapp';
import { friendlyError } from '../lib/errors';
import { STORE } from '../config/store';

const ACTION_LABEL = {
  abierto: 'Reabrir',
  en_revision: 'Tomar el caso (en revisión)',
  resuelto: 'Marcar como resuelto',
  rechazado: 'Rechazar reclamo',
};

export default function ClaimDetail() {
  const { code } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null); // último cambio, para avisar al cliente por WhatsApp

  const { data, loading, error, reload } = useAsync(async () => {
    const [claim, order] = await Promise.all([getClaimFull(code), getOrderFull(code)]);
    return { claim, order };
  }, [code]);

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data.claim) return <ErrorState message="Reclamo no encontrado." />;
  const { claim, order } = data;
  const customer = claim.customer ?? { name: 'Cliente', email: '', phone: '' };
  const actions = Object.keys(CLAIM_STATUS).filter((s) => s !== claim.status);

  const change = async (status) => {
    if (status === 'rechazado' && !window.confirm('¿Rechazar este reclamo? El cliente verá tu respuesta.')) return;
    setBusy(true);
    try {
      await updateClaimStatus(claim, status, note, user?.email);
      toast.success(`Reclamo actualizado a "${claimStatusLabel(status)}".`);
      setNotice({ status, note: note.trim() });
      setNote('');
      await reload();
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  const hello = `Hola ${customer.name.split(' ')[0]}, te escribimos de ${STORE.name} por tu reclamo del pedido ${claim.orderCode}.`;
  const msg = hello;
  const noticeMsg = notice && `${hello}\n\nEstado: ${claimStatusLabel(notice.status)}.${notice.note ? `\n${notice.note}` : ''}\n\nPuedes ver el detalle aquí: ${window.location.origin}/pedido/${claim.orderCode}#reclamo`;

  return (
    <>
      <div className="admin-head">
        <div>
          <Link to="/admin/reclamos" className="small"><ArrowLeft size={14} /> Reclamos</Link>
          <h1 className="mono">{claim.orderCode}</h1>
          <span className="muted small">Registrado {formatDateTime(claim.createdAt)}</span>
        </div>
        <span className={`status status-${claimStatusTone(claim.status)} status-lg`}>{claimStatusLabel(claim.status)}</span>
      </div>

      {notice && customer.phone && (
        <div className="alert alert-info">
          <MessageCircle size={18} /> Reclamo actualizado. ¿Avisar al cliente?{' '}
          <a className="btn btn-whatsapp btn-sm" href={waToCustomer(customer.phone, noticeMsg)} target="_blank" rel="noopener noreferrer" onClick={() => setNotice(null)}>Enviar aviso por WhatsApp</a>
        </div>
      )}
      {awaitingTeam(claim) && (
        <div className="alert alert-warning">El cliente escribió un mensaje nuevo. Revisa el historial y respóndele.</div>
      )}

      <div className="admin-grid wide-left">
        <div>
          <div className="panel">
            <h3>{claimTypeLabel(claim.type)}</h3>
            <p>{claim.description}</p>
            {claim.photoUrl && (
              <a href={claim.photoUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm"><ExternalLink size={14} /> Ver foto del cliente</a>
            )}
            <div className="gap-row mt-2">
              <a className="btn btn-whatsapp btn-sm" href={waToCustomer(customer.phone, msg)} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} /> WhatsApp al cliente</a>
              <a className="btn btn-outline btn-sm" href={`mailto:${customer.email}?subject=${encodeURIComponent(`Tu reclamo del pedido ${claim.orderCode}`)}`}>Correo: {customer.email}</a>
            </div>
          </div>
          {order && (
            <div className="panel">
              <div className="row-between">
                <h3>Pedido</h3>
                <span className={`status status-${statusTone(order.status)}`}>{statusLabel(order.status)}</span>
              </div>
              <OrderSummary order={order} />
              <Link to={`/admin/pedidos/${order.code}`} className="btn btn-outline btn-sm mt-2">Abrir pedido</Link>
            </div>
          )}
        </div>

        <div>
          <div className="panel">
            <h3>Responder y cambiar estado</h3>
            <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Respuesta para el cliente (la verá en la página de su pedido)" />
            <div className="state-actions">
              {actions.map((s) => (
                <button key={s} type="button" className={`state-btn ${s === 'rechazado' ? 'danger' : ''}`} disabled={busy} onClick={() => change(s)}>
                  {ACTION_LABEL[s]}
                </button>
              ))}
            </div>
            {claim.assignedTo && <p className="muted small mt-2">Último en atender: {claim.assignedTo}</p>}
          </div>

          <div className="panel">
            <h3>Historial</h3>
            <ul className="history">
              {[...claim.history].reverse().map((h, i) => (
                <li key={i}>
                  <span className={`status status-${claimStatusTone(h.status)}`}>{claimStatusLabel(h.status)}</span>
                  <small className="muted">{formatDateTime(h.at)}{h.by ? ` · ${h.by}` : ''}</small>
                  {h.note && <p>{h.note}</p>}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </>
  );
}
