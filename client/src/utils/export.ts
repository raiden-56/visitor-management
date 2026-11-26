/**
 * Client-side exports. In live mode the server also exposes report endpoints;
 * these helpers export whatever the user is currently looking at.
 * Formula-injection is neutralised for CSV/Excel (values starting with = + - @).
 */
export type ExportRow = Record<string, string | number | null | undefined>;

const safe = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
};

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportCsv(rows: ExportRow[], filename: string) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const esc = (v: unknown) => `"${safe(v).replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\r\n');
  download(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }), `${filename}.csv`);
}

/** Excel-compatible SpreadsheetML workbook (opens natively in Excel, no extra dependency). */
export function exportExcel(rows: ExportRow[], filename: string, sheet = 'Report') {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const x = (v: unknown) => safe(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const cell = (v: unknown) => (typeof v === 'number' ? `<Cell><Data ss:Type="Number">${v}</Data></Cell>` : `<Cell><Data ss:Type="String">${x(v)}</Data></Cell>`);
  const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Styles><Style ss:ID="h"><Font ss:Bold="1"/><Interior ss:Color="#E7EAE6" ss:Pattern="Solid"/></Style></Styles>
<Worksheet ss:Name="${x(sheet).slice(0, 31)}"><Table>
<Row>${headers.map((h) => `<Cell ss:StyleID="h"><Data ss:Type="String">${x(h)}</Data></Cell>`).join('')}</Row>
${rows.map((r) => `<Row>${headers.map((h) => cell(r[h])).join('')}</Row>`).join('\n')}
</Table></Worksheet></Workbook>`;
  download(new Blob([xml], { type: 'application/vnd.ms-excel' }), `${filename}.xls`);
}

export async function exportPdf(rows: ExportRow[], filename: string, title: string, subtitle?: string) {
  if (!rows.length) return;
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ orientation: Object.keys(rows[0]).length > 6 ? 'landscape' : 'portrait', unit: 'pt' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(32, 38, 34);
  doc.text(title, 40, 48);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 112, 103);
  doc.text(`${subtitle ? subtitle + ' · ' : ''}Generated ${new Date().toLocaleString()} · GateFlow`, 40, 64);
  const headers = Object.keys(rows[0]);
  autoTable(doc, {
    startY: 80,
    head: [headers],
    body: rows.map((r) => headers.map((h) => String(r[h] ?? ''))),
    styles: { fontSize: 8, cellPadding: 5, textColor: [32, 38, 34], lineColor: [231, 234, 230], lineWidth: 0.5 },
    headStyles: { fillColor: [23, 76, 52], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [247, 247, 243] },
    margin: { left: 40, right: 40 },
  });
  doc.save(`${filename}.pdf`);
}
