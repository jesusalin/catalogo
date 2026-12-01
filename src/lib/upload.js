/**
 * Subida de imágenes a Cloudinary (plan gratuito) con un "upload preset" sin firma.
 * Configura en .env:
 *   VITE_CLOUDINARY_CLOUD_NAME=tu-cloud
 *   VITE_CLOUDINARY_UPLOAD_PRESET=eark_unsigned
 * Si no están, los formularios siguen aceptando enlaces https:// como antes.
 */
const env = import.meta.env ?? {};
const CLOUD = env.VITE_CLOUDINARY_CLOUD_NAME;
const PRESET = env.VITE_CLOUDINARY_UPLOAD_PRESET;

export const uploadEnabled = Boolean(CLOUD && PRESET);
export const MAX_UPLOAD_MB = 5;

export const uploadImage = async (file, folder = 'eark') => {
  if (!uploadEnabled) throw new Error('La subida de imágenes no está configurada.');
  if (!file?.type?.startsWith('image/')) throw new Error('El archivo debe ser una imagen.');
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) throw new Error(`La imagen pesa más de ${MAX_UPLOAD_MB} MB.`);
  const body = new FormData();
  body.append('file', file);
  body.append('upload_preset', PRESET);
  body.append('folder', folder);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD}/image/upload`, { method: 'POST', body });
  if (!res.ok) throw new Error('No se pudo subir la imagen. Inténtalo otra vez.');
  const data = await res.json();
  // f_auto,q_auto: Cloudinary entrega el formato y peso óptimos para cada navegador.
  return data.secure_url.replace('/upload/', '/upload/f_auto,q_auto/');
};
