import { Star } from 'lucide-react';

/** Estrellas de solo lectura (admite medias por redondeo). */
export function Stars({ value = 0, size = 16, label }) {
  const rounded = Math.round(value * 2) / 2;
  return (
    <span className="stars" role="img" aria-label={label ?? `${value.toFixed(1)} de 5 estrellas`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} className={n <= rounded ? 'on' : n - 0.5 === rounded ? 'half' : ''} aria-hidden="true" />
      ))}
    </span>
  );
}

/** Selector de 1 a 5 estrellas (accesible con teclado: son radios). */
export function StarInput({ value, onChange, size = 28 }) {
  const labels = ['', 'Muy malo', 'Malo', 'Regular', 'Bueno', 'Excelente'];
  return (
    <div className="star-input" role="radiogroup" aria-label="Calificación">
      {[1, 2, 3, 4, 5].map((n) => (
        <label key={n} title={labels[n]}>
          <input type="radio" name="rating" value={n} checked={value === n} onChange={() => onChange(n)} />
          <Star size={size} className={n <= value ? 'on' : ''} aria-hidden="true" />
          <span className="sr-only">{n} estrella(s) · {labels[n]}</span>
        </label>
      ))}
      {value > 0 && <span className="muted small">{labels[value]}</span>}
    </div>
  );
}
