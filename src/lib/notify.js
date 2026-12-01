/**
 * Avisos por correo con EmailJS (opcional y gratis hasta 200 correos/mes).
 * Si las variables VITE_EMAILJS_* no están en .env, no se envía nada y la tienda funciona igual.
 *
 * En emailjs.com crea UNA plantilla con estas variables: {{to_email}}, {{subject}}, {{message}}
 * (en "To Email" pon {{to_email}} y en "Subject" pon {{subject}}).
 */
import { STORE } from '../config/store';
import { moneyCents } from './format';
import { statusLabel, paymentLabel } from './orderStatus';

const env = import.meta.env ?? {};
const CFG = {
  serviceId: env.VITE_EMAILJS_SERVICE_ID,
  templateId: env.VITE_EMAILJS_TEMPLATE_ID,
  publicKey: env.VITE_EMAILJS_PUBLIC_KEY,
  storeEmail: env.VITE_STORE_EMAIL,
};

export const emailEnabled = Boolean(CFG.serviceId && CFG.templateId && CFG.publicKey);

/** Envía un correo. Nunca lanza error: si falla, solo lo registra en la consola. */
export const sendEmail = async (to, subject, message) => {
  if (!emailEnabled || !to) return false;
  try {
    const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: CFG.serviceId,
        template_id: CFG.templateId,
        user_id: CFG.publicKey,
        template_params: { to_email: to, subject, message, store_name: STORE.name },
      }),
    });
    if (!res.ok) throw new Error(`EmailJS ${res.status}`);
    return true;
  } catch (e) {
    console.warn('[avisos] No se pudo enviar el correo:', e?.message || e);
    return false;
  }
};

const siteUrl = () => (typeof window !== 'undefined' ? window.location.origin : '');
const itemsText = (order) => order.items.map((i) => `• ${i.qty} x ${i.name} (Talla ${i.size})`).join('\n');

export const notifyNewOrder = (order) => {
  if (!emailEnabled) return;
  const link = `${siteUrl()}/pedido/${order.code}`;
  sendEmail(order.customer?.email, `Recibimos tu pedido ${order.code}`,
    `Hola ${order.customer?.name?.split(' ')[0] ?? ''}, gracias por tu compra en ${STORE.name}.\n\n${itemsText(order)}\n\nTotal: ${moneyCents(order.totalCents)} · Pago: ${paymentLabel(order.paymentMethod)}\n\nSigue tu pedido aquí: ${link}`);
  sendEmail(CFG.storeEmail, `Nuevo pedido ${order.code} · ${moneyCents(order.totalCents)}`,
    `Nuevo pedido en la web.\n\n${itemsText(order)}\n\nTotal: ${moneyCents(order.totalCents)} · ${paymentLabel(order.paymentMethod)} · ${order.shipping?.district}\n\nRevísalo: ${siteUrl()}/admin/pedidos/${order.code}`);
};

export const notifyOrderStatus = (order, status, note) => {
  if (!emailEnabled) return;
  sendEmail(order.customer?.email, `Tu pedido ${order.code}: ${statusLabel(status)}`,
    `Hola ${order.customer?.name?.split(' ')[0] ?? ''}, tu pedido ${order.code} ahora está: ${statusLabel(status)}.${note ? `\n\nNota: ${note}` : ''}\n\nVer pedido: ${siteUrl()}/pedido/${order.code}`);
};

export const notifyNewClaim = (code, typeLabel) => {
  if (!emailEnabled) return;
  sendEmail(CFG.storeEmail, `Nuevo reclamo del pedido ${code}`,
    `Un cliente registró un reclamo: ${typeLabel}.\n\nAtiéndelo: ${siteUrl()}/admin/reclamos/${code}`);
};

export const notifyClaimUpdate = (email, code, statusText, note) => {
  if (!emailEnabled) return;
  sendEmail(email, `Tu reclamo del pedido ${code}: ${statusText}`,
    `Tu reclamo del pedido ${code} ahora está: ${statusText}.${note ? `\n\nRespuesta del equipo: ${note}` : ''}\n\nVer detalle: ${siteUrl()}/pedido/${code}#reclamo`);
};

export const notifyClaimReply = (code) => {
  if (!emailEnabled) return;
  sendEmail(CFG.storeEmail, `El cliente respondió en el reclamo ${code}`,
    `Hay una nueva respuesta del cliente.\n\nVer reclamo: ${siteUrl()}/admin/reclamos/${code}`);
};
