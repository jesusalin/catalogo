/**
 * Exporta filas a CSV listo para Excel en español:
 * separador ";" y BOM UTF-8 para que se vean bien las tildes y la ñ.
 */
const cell = (v) => {
  if (v == null) return '';
  const s = String(v);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const toCsv = (headers, rows) => [headers, ...rows].map((r) => r.map(cell).join(';')).join('\r\n');

export const downloadCsv = (filename, headers, rows) => {
  const blob = new Blob(['﻿', toCsv(headers, rows)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** Montos para Excel: número con coma decimal (S/ 12,50 → 12,50). */
export const csvMoney = (cents) => (cents / 100).toFixed(2).replace('.', ',');
