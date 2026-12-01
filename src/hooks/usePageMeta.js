import { useEffect } from 'react';
import { STORE } from '../config/store';

const DEFAULT_TITLE = `${STORE.name} · ${STORE.tagline}`;

const setMeta = (attr, key, value) => {
  if (!value) return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', value);
};

/**
 * Título, descripción e imagen de la página actual (Google los lee al indexar).
 * Nota: WhatsApp/Facebook no ejecutan JavaScript; para ellos vale lo que está en index.html.
 */
export function usePageMeta({ title, description, image } = {}) {
  useEffect(() => {
    const prevTitle = document.title;
    const fullTitle = title ? `${title} · ${STORE.name}` : DEFAULT_TITLE;
    document.title = fullTitle;
    setMeta('property', 'og:title', fullTitle);
    setMeta('name', 'twitter:title', fullTitle);
    if (description) {
      setMeta('name', 'description', description);
      setMeta('property', 'og:description', description);
    }
    if (image) setMeta('property', 'og:image', image);
    return () => { document.title = prevTitle; };
  }, [title, description, image]);
}
