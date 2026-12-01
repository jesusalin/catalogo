import { useEffect } from 'react';

/** Si la URL termina en #id, baja hasta ese elemento cuando ya está en pantalla (las páginas cargan datos primero). */
export function useScrollToHash(id, ready = true) {
  useEffect(() => {
    if (!ready || typeof window === 'undefined' || window.location.hash !== `#${id}`) return undefined;
    const t = setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
    return () => clearTimeout(t);
  }, [id, ready]);
}
