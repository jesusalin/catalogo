import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { uploadEnabled, uploadImage } from '../../lib/upload';
import { useToast } from '../../context/ToastContext';

/** Botón "Subir foto". No se muestra si Cloudinary no está configurado. */
export default function ImageUpload({ onUploaded, folder, label = 'Subir foto', className = 'btn btn-outline btn-sm' }) {
  const input = useRef(null);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (!uploadEnabled) return null;

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      onUploaded(await uploadImage(file, folder));
      toast.success('Imagen subida.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <input ref={input} type="file" accept="image/*" hidden onChange={pick} />
      <button type="button" className={className} disabled={busy} onClick={() => input.current?.click()}>
        <Upload size={14} /> {busy ? 'Subiendo...' : label}
      </button>
    </>
  );
}
