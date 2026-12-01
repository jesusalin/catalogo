import { useEffect, useMemo, useState } from 'react';

/**
 * Pagina una lista en memoria. Vuelve a la página 1 cuando cambia resetKey (filtros, búsqueda).
 * Devuelve { pageItems, page, pages, setPage, total }.
 */
export function usePaged(list, pageSize = 20, resetKey = '') {
  const [page, setPage] = useState(1);
  const total = list?.length ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));

  useEffect(() => { setPage(1); }, [resetKey]);
  useEffect(() => { if (page > pages) setPage(pages); }, [page, pages]);

  const pageItems = useMemo(
    () => (list ?? []).slice((page - 1) * pageSize, page * pageSize),
    [list, page, pageSize],
  );
  return { pageItems, page, pages, setPage, total, pageSize };
}
