import { useState } from 'react';

const FALLBACK = '/img/placeholder.svg';

/** <img> con respaldo si la URL externa falla y carga diferida. */
export default function SafeImage({ src, alt = '', className = '', eager = false, ...rest }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const broken = !src || failedSrc === src;
  return (
    <img
      src={broken ? FALLBACK : src}
      alt={alt}
      className={className}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailedSrc(src)}
      {...rest}
    />
  );
}
