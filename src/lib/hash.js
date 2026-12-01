/** SHA-256 en hexadecimal (usa la Web Crypto API del navegador). */
export const sha256Hex = async (text) => {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
};

/** Huella del correo que se guarda en el pedido público (sirve para rastrear sin exponer el correo). */
export const emailHash = (email) => sha256Hex((email || '').trim().toLowerCase());
