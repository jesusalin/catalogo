import { ChevronLeft, ChevronRight } from 'lucide-react';

/** Paginación simple: « Anterior · Página X de Y · Siguiente ». */
export default function Pager({ page, pages, setPage, total, pageSize }) {
  if (pages <= 1) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <nav className="pager" aria-label="Paginación">
      <button type="button" className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
        <ChevronLeft size={14} /> Anterior
      </button>
      <span className="muted small">{from}–{to} de {total} · Página {page} de {pages}</span>
      <button type="button" className="btn btn-outline btn-sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>
        Siguiente <ChevronRight size={14} />
      </button>
    </nav>
  );
}
