import {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType,
  ShadingType, AlignmentType, BorderStyle, Footer, VerticalAlign,
} from 'docx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { TABLES, ORDER, normalizeReport, tableRows } from './executionReportSchema.js';

const NAVY = '1F374B';
const LIGHT = 'F2F5F7';
const GRAY = '69737D';
const FONT = 'Aptos';
const CONTENT_W = 10656; // Letter, 0.55" margins (template jaisa)

// ======================= WORD (.docx) =======================
const scaleWidths = (w) => {
  const total = w.reduce((a, b) => a + b, 0);
  const s = w.map((x) => Math.floor((x * CONTENT_W) / total));
  s[s.length - 1] += CONTENT_W - s.reduce((a, b) => a + b, 0);
  return s;
};

const line = { style: BorderStyle.SINGLE, size: 4, color: 'B8C0C8' };
const borders = { top: line, bottom: line, left: line, right: line };

const makeCell = (text, width, { head = false, label = false } = {}) =>
  new TableCell({
    width: { size: width, type: WidthType.DXA },
    borders,
    verticalAlign: VerticalAlign.CENTER,
    margins: { top: 28, bottom: 28, left: 80, right: 80 },
    shading: head
      ? { type: ShadingType.CLEAR, fill: NAVY, color: 'auto' }
      : label
      ? { type: ShadingType.CLEAR, fill: LIGHT, color: 'auto' }
      : undefined,
    children: String(text ?? '')
      .split('\n')
      .map(
        (t) =>
          new Paragraph({
            children: [new TextRun({ text: t, bold: head || label, size: 15, color: head ? 'FFFFFF' : '1A1A1A', font: FONT })],
          })
      ),
  });

const makeTable = (cfg, rows) => {
  const widths = scaleWidths(cfg.widths);
  return new Table({
    width: { size: CONTENT_W, type: WidthType.DXA },
    columnWidths: widths,
    rows: [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: cfg.head.map((h, i) => makeCell(h, widths[i], { head: true })),
      }),
      ...rows.map(
        (r) =>
          new TableRow({
            cantSplit: true,
            children: r.map((t, i) => makeCell(t, widths[i], { label: cfg.labelCols.includes(i) })),
          })
      ),
    ],
  });
};

const centered = (text, { size, bold, color, after = 40 }) =>
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after },
    children: [new TextRun({ text, size, bold, color, font: FONT })],
  });

const heading = (text, pageBreakBefore = false) =>
  new Paragraph({
    pageBreakBefore,
    keepNext: true,
    spacing: { before: 240, after: 100 },
    children: [new TextRun({ text, bold: true, size: 24, color: NAVY, font: FONT })],
  });

export const buildExecutionReportDoc = (report) => {
  const r = normalizeReport(report);
  const rows = tableRows(r, false);

  const children = [
    centered('BRICKNBATH', { size: 36, bold: true, color: NAVY }),
    centered('BATHROOM RENOVATION', { size: 20, bold: true, color: GRAY }),
    centered('FINAL EXECUTION & PROGRESS REPORT', { size: 32, bold: true, color: NAVY, after: 60 }),
    centered('PROJECT EXECUTION  |  QUALITY INSPECTION  |  COMPLETION & HANDOVER', { size: 16, color: GRAY, after: 120 }),
  ];

  ORDER.forEach((key) => {
    children.push(heading(TABLES[key].title, key === 'stages'));
    children.push(makeTable(TABLES[key], rows[key]));
    children.push(new Paragraph({ spacing: { after: 60 }, children: [] }));
  });

  return new Document({
    styles: { default: { document: { run: { font: FONT, size: 18 } } } },
    sections: [
      {
        properties: {
          page: {
            size: { width: 12240, height: 15840 },
            margin: { top: 792, right: 792, bottom: 792, left: 792 },
          },
        },
        footers: {
          default: new Footer({
            children: [
              centered('BRICKNBATH  |  BATHROOM MEETS LIFESTYLE  |  FINAL EXECUTION REPORT', { size: 14, color: GRAY, after: 0 }),
            ],
          }),
        },
        children,
      },
    ],
  });
};

// ======================= PDF =======================
export const buildExecutionReportPdf = (report) => {
  const r = normalizeReport(report);
  const rows = tableRows(r, true); // PDF ke font mein ☐ nahi hota, isliye [ ] / [x]

  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 40;
  const CW = W - M * 2;
  let y = 46;

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(31, 55, 75);
  doc.setFontSize(20);
  doc.text('BRICKNBATH', W / 2, y, { align: 'center' });
  doc.setFontSize(9);
  doc.setTextColor(105, 115, 125);
  doc.text('BATHROOM RENOVATION', W / 2, y + 14, { align: 'center' });
  doc.setFontSize(16);
  doc.setTextColor(31, 55, 75);
  doc.text('FINAL EXECUTION & PROGRESS REPORT', W / 2, y + 36, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(105, 115, 125);
  doc.text('PROJECT EXECUTION  |  QUALITY INSPECTION  |  COMPLETION & HANDOVER', W / 2, y + 50, { align: 'center' });
  y += 76;

  ORDER.forEach((key) => {
    const cfg = TABLES[key];
    if (key === 'stages') {
      doc.addPage();
      y = 46;
    } else if (y > H - 170) {
      doc.addPage();
      y = 46;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(31, 55, 75);
    doc.text(cfg.title, M, y);

    const total = cfg.widths.reduce((a, b) => a + b, 0);
    const columnStyles = {};
    cfg.widths.forEach((w, i) => {
      columnStyles[i] = { cellWidth: (w / total) * CW };
      if (cfg.labelCols.includes(i)) {
        columnStyles[i].fillColor = [242, 245, 247];
        columnStyles[i].fontStyle = 'bold';
      }
    });

    autoTable(doc, {
      startY: y + 8,
      margin: { left: M, right: M, bottom: 40 },
      head: [cfg.head],
      body: rows[key],
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 7.5, cellPadding: 3, lineColor: [184, 192, 200], lineWidth: 0.4, textColor: 26, valign: 'middle' },
      headStyles: { fillColor: [31, 55, 75], textColor: 255, fontStyle: 'bold' },
      columnStyles,
    });
    y = doc.lastAutoTable.finalY + 22;
  });

  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i += 1) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(105, 115, 125);
    doc.text('BRICKNBATH  |  BATHROOM MEETS LIFESTYLE  |  FINAL EXECUTION REPORT', W / 2, H - 22, { align: 'center' });
  }
  return doc;
};

// ======================= download helpers =======================
const safeName = (name) => (name || 'Final-Execution-Report').replace(/[^\w-]+/g, '-');

const downloadBlob = (blob, fileName) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

export const exportExecutionReportDocx = async (report, name) => {
  const blob = await Packer.toBlob(buildExecutionReportDoc(report));
  downloadBlob(blob, `${safeName(name)}.docx`);
};

export const exportExecutionReportPdf = (report, name) => {
  buildExecutionReportPdf(report).save(`${safeName(name)}.pdf`);
};