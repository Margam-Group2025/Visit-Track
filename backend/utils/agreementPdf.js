const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');

// Dynamic BRICKNBATH agreement renderer. Keeps the existing agreement data keys
// and legal clauses, but lays out text and tables according to their actual height.
const PAGE = { width: 595.28, height: 841.89, margin: 46 };
const C = {
  navy: rgb(0.09, 0.18, 0.30),
  navy2: rgb(0.13, 0.25, 0.39),
  gold: rgb(0.78, 0.57, 0.22),
  ink: rgb(0.13, 0.16, 0.20),
  muted: rgb(0.39, 0.44, 0.50),
  line: rgb(0.86, 0.88, 0.91),
  pale: rgb(0.95, 0.96, 0.97),
  white: rgb(1, 1, 1),
};

const clean = (value) => {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.map(clean).filter(Boolean).join(' | ');
  if (typeof value === 'object') return Object.values(value).map(clean).filter(Boolean).join(' | ');
  return String(value).replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-')
    .replace(/×/g, 'x').replace(/•/g, '-').replace(/₹/g, 'INR');
};
const val = (d, key, fallback = 'Not specified') => clean(d[key]) || fallback;
const dateVal = (d, key) => {
  const v = clean(d[key]);
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const [y, m, day] = v.split('-');
    return `${day}/${m}/${y}`;
  }
  return v || 'Not specified';
};

async function generateAgreementPdf(input = {}) {
  const data = input?.data && typeof input.data === 'object' && !Array.isArray(input.data)
    ? input.data : input;
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const pages = [];
  let page, y, pageNo = 0;

  const addPage = (first = false) => {
    page = pdf.addPage([PAGE.width, PAGE.height]);
    pages.push(page); pageNo += 1;
    y = PAGE.height - 58;
    page.drawRectangle({ x: 0, y: PAGE.height - 12, width: PAGE.width, height: 12, color: C.gold });
    page.drawText('BRICKNBATH', { x: PAGE.margin, y: PAGE.height - 39, size: 12, font: bold, color: C.navy });
    page.drawText('HOME RENOVATION AGREEMENT', { x: PAGE.margin, y: PAGE.height - 53, size: 7.5, font: regular, color: C.muted });
    page.drawText(first ? 'AGREEMENT DOCUMENT' : 'BRICKNBATH  |  AGREEMENT', {
      x: PAGE.width - PAGE.margin - 150, y: PAGE.height - 42, size: 7, font: bold, color: C.gold,
    });
    return page;
  };
  const footer = () => {
    page.drawLine({ start: { x: PAGE.margin, y: 34 }, end: { x: PAGE.width - PAGE.margin, y: 34 }, thickness: 0.6, color: C.line });
    page.drawText(`BRICKNBATH  |  ${clean(data.agreement_reference_number) || 'Agreement'}  |  Page ${pageNo}`, {
      x: PAGE.margin, y: 20, size: 7, font: regular, color: C.muted,
    });
  };
  addPage(true);

  const ensure = (height) => {
    if (y - height < 56) { footer(); addPage(false); }
  };
  const wrap = (text, font, size, maxWidth) => {
    const words = clean(text).split(' ');
    const lines = []; let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth || !line) line = candidate;
      else { lines.push(line); line = word; }
    }
    if (line) lines.push(line);
    return lines.length ? lines : [''];
  };
  const paragraph = (text, opts = {}) => {
    const size = opts.size || 9.2, font = opts.bold ? bold : regular;
    const lineH = opts.lineH || size * 1.48, color = opts.color || C.ink;
    const indent = opts.indent || 0, width = PAGE.width - PAGE.margin * 2 - indent;
    const lines = wrap(text, font, size, width);
    ensure(lines.length * lineH + (opts.gapAfter ?? 7));
    for (const line of lines) {
      page.drawText(line, { x: PAGE.margin + indent, y: y - size, size, font, color });
      y -= lineH;
    }
    y -= opts.gapAfter ?? 7;
  };
  const section = (title, number = '') => {
    ensure(36); y -= 5;
    page.drawRectangle({ x: PAGE.margin, y: y - 18, width: PAGE.width - PAGE.margin * 2, height: 23, color: C.navy });
    page.drawText(`${number ? `${number}  ` : ''}${title.toUpperCase()}`, {
      x: PAGE.margin + 10, y: y - 11.5, size: 9.3, font: bold, color: C.white,
    });
    y -= 31;
  };
  const table = (headers, rows, widths, opts = {}) => {
    const totalW = widths.reduce((a, b) => a + b, 0);
    const pad = opts.pad ?? 6, fs = opts.size ?? 8;
    const drawRow = (cells, header = false, emphasize = false) => {
      const cellLines = cells.map((c, i) => wrap(c, header || emphasize ? bold : regular, fs, widths[i] - pad * 2));
      const maxLines = Math.max(1, ...cellLines.map(a => a.length));
      const rowH = Math.max(opts.minRowH || 22, maxLines * (fs * 1.35) + pad * 2);
      ensure(rowH + 1);
      let x = PAGE.margin;
      for (let i = 0; i < cells.length; i++) {
        page.drawRectangle({ x, y: y - rowH, width: widths[i], height: rowH,
          color: header ? C.navy2 : emphasize ? C.pale : C.white,
          borderColor: C.line, borderWidth: 0.55 });
        let ty = y - pad - fs;
        for (const line of cellLines[i]) {
          page.drawText(line, { x: x + pad, y: ty, size: fs,
            font: header || emphasize ? bold : regular,
            color: header ? C.white : C.ink });
          ty -= fs * 1.35;
        }
        x += widths[i];
      }
      y -= rowH;
    };
    drawRow(headers, true);
    rows.forEach((r) => drawRow(r, false, Boolean(r.__emphasize)));
    y -= 9;
  };
  const labelValueTable = (rows) => table(['PARTICULARS', 'DETAILS'], rows, [150, PAGE.width - PAGE.margin * 2 - 150], { size: 8.2 });

  // Cover / parties summary
  y -= 7;
  page.drawText('HOME RENOVATION', { x: PAGE.margin, y: y - 26, size: 23, font: bold, color: C.navy });
  page.drawText('AGREEMENT', { x: PAGE.margin, y: y - 51, size: 23, font: bold, color: C.navy });
  y -= 70;
  paragraph(`${clean(data.project_title) || 'Renovation Project'}  |  ${clean(data.project_site_address) || 'Project site to be confirmed'}`, { size: 10, bold: true, color: C.gold, gapAfter: 12 });
  labelValueTable([
    ['Agreement Date', dateVal(data, 'agreement_date')],
    ['Customer', val(data, 'customer_name')],
    ['Project / Site', `${clean(data.project_title)} - ${clean(data.project_site_address)}`.replace(/^ - | - $/g, '') || 'Not specified'],
    ['Agreement Reference', val(data, 'agreement_reference_number')],
    ['Company', 'BRICKNBATH, 2nd Floor, Jayadev Vihar, Plot No. 357/3471, Nayapalli, Bhubaneswar, Odisha 751013'],
  ]);
  paragraph(`THIS AGREEMENT is made on ${dateVal(data, 'agreement_date')} between ${val(data, 'customer_name')} (the "Customer") and BRICKNBATH, having its principal place of business at 2nd Floor, Jayadev Vihar, Plot No. 357/3471, Nayapalli, Bhubaneswar, Odisha 751013 (the "Company").`);

  section('Background');
  paragraph(`WHEREAS, the Customer desires to undertake ${val(data, 'project_description')} at ${val(data, 'project_site_address')}; and`);
  paragraph('WHEREAS, the Company agrees to undertake the renovation work in accordance with the agreed scope, customer requirements, quotation and applicable written approvals.');
  paragraph('NOW, THEREFORE, in consideration of the mutual understanding and commitments set out in this Agreement, the parties agree as follows:');

  section('Scope of Work', '1.');
  paragraph('1.1 The Company shall coordinate and/or execute the renovation work described in Schedule A - Agreed Scope of Work, subject to the final approved quotation, site conditions and written customer confirmation.');
  paragraph(`1.2 The scope covers ${val(data, 'project_scope_summary')}, based on the selected ${val(data, 'selected_package')} and the add-on work listed in the approved quotation.`);
  paragraph('1.3 Any addition, deletion, substitution or material change to the approved scope shall be confirmed in writing by both parties and may result in a corresponding revision to price and/or schedule.');

  section('Contract Price and Payment Terms', '2.');
  paragraph(`2.1 The total payable quotation value is ${val(data, 'total_contract_value')} (${val(data, 'gst_status')}), as stated in quotation no. ${val(data, 'quotation_number')} dated ${dateVal(data, 'quotation_date')}.`);
  table(['PAYMENT MILESTONE', 'PERCENTAGE', 'AMOUNT'], [
    ['Booking advance', val(data, 'payment_1_percentage', ''), val(data, 'payment_1_amount', '')],
    ['Before material delivery', val(data, 'payment_2_percentage', ''), val(data, 'payment_2_amount', '')],
    ['Before installation', val(data, 'payment_3_percentage', ''), val(data, 'payment_3_amount', '')],
    ['Before project handover', val(data, 'payment_4_percentage', ''), val(data, 'payment_4_amount', '')],
  ], [250, 105, 148], { size: 8.2 });
  paragraph(`2.3 The booking advance paid to the Company or its authorized team is non-refundable. However, the Customer may request cancellation within ${val(data, 'cancellation_request_days')} days of payment. Any cancellation request made after ${val(data, 'cancellation_request_days')} days will attract applicable cancellation charges, payable by the Customer.`);
  paragraph(`2.4 Payment method: ${val(data, 'payment_methods')}. Any item identified in the approved quotation as extra, provisional or site-dependent shall be billed accordingly after confirmation.`);

  section('Project Timeframe', '3.');
  paragraph(`3.1 Proposed commencement date: ${dateVal(data, 'project_start_date')}.`);
  paragraph(`3.2 Target completion date: ${dateVal(data, 'target_completion_date')}.`);
  paragraph(`3.3 The minimum project completion timeline stated in the quotation is ${val(data, 'minimum_project_days')} days from the official project commencement date. The timeline may be extended depending on additional work, selected add-ons, modifications, material availability, customer approvals or site requirements. Any material schedule change shall be communicated to the Customer.`);

  section('Customer Approvals and Design', '4.');
  paragraph('4.1 The Customer shall review and approve the final design, product selections, materials, finishes and quotation before procurement or installation, where applicable.');
  section('Site Conditions and Additional Work', '5.');
  paragraph(`5.1 The standard package is applicable to ${val(data, 'standard_bathroom_size')} bathroom. Additional bathroom area/height and any additional work will be charged separately.`);
  paragraph('5.2 Final package and add-on pricing may change after final selection, detailed measurement and site confirmation.');
  paragraph('5.3 Any relocation/diversion of existing plumbing points, electrical points or other site-specific civil work beyond the standard package will be charged separately.');
  paragraph('5.4 Material shifting/access conditions may affect execution planning and timeline, particularly where lift access is unavailable. This will be discussed with the Customer.');

  section('Materials and Specifications', '6.');
  paragraph(`6.1 Product and material specifications shall follow the final approved quotation and selections. 6.2 The package inclusions are as stated in the quotation, including ${val(data, 'package_inclusions')}.`);
  section('Warranty', '7.');
  paragraph('7.1 Warranty for workmanship and supplied materials shall be as stated in the final approved quotation or applicable product warranty.');
  paragraph('7.2 Manufacturer warranties shall remain subject to the respective manufacturer\'s terms and conditions.');
  section('Termination', '8.');
  paragraph('8.1 Either party may request termination by written notice, subject to settlement of completed work, approved purchases, committed material costs and other amounts properly due up to the effective termination date.');
  paragraph('8.2 The booking advance shall be non-refundable as stated in Clause 2.3. Customer-specific or customized items already fabricated or ordered shall be treated in accordance with the approved quotation and applicable supplier terms.');
  section('Dispute Resolution', '9.');
  paragraph('9.1 The parties shall first attempt to resolve any dispute through good-faith discussion and written clarification of the scope, quotation, site condition or approval.');
  paragraph('9.2 If the dispute cannot be resolved through discussion, the parties may pursue mediation or other remedies available under applicable law.');
  section('Governing Law', '10.');
  paragraph('10.1 This Agreement shall be governed by the laws of India. Subject to the dispute-resolution provisions, courts having competent jurisdiction in Bhubaneswar, Odisha shall have jurisdiction over disputes arising from this Agreement.');
  section('General Provisions', '11.');
  paragraph('11.1 This Agreement, together with the final approved quotation, approved design/drawings and Schedule A, records the agreed commercial and technical understanding between the parties.');
  paragraph('11.2 Any amendment or variation shall be recorded in writing and approved by both parties.');

  // Schedule A - variable height tables naturally wrap and continue across pages.
  section('Schedule A - Agreed Scope of Work');
  paragraph(`Based on the approved renovation quotation dated ${dateVal(data, 'quotation_date')}.`, { size: 8.5, color: C.muted });
  section('A. Project Information');
  labelValueTable([
    ['Customer', val(data, 'customer_name')], ['Site', val(data, 'project_site_address')],
    ['Project / Areas', val(data, 'project_area_names')], ['Selected Package', val(data, 'selected_package')],
    ['Quotation No.', val(data, 'quotation_number')], ['STO / Sales Representative', val(data, 'sto_name')],
    ['Quotation Date', dateVal(data, 'quotation_date')],
  ]);
  section('B. Area / Measurement Details');
  const areaRows = [
    [val(data, 'area_1_name', ''), val(data, 'area_1_dimensions', ''), val(data, 'area_1_floor_area', ''), val(data, 'area_1_wall_area', '')],
    [val(data, 'area_2_name', ''), val(data, 'area_2_dimensions', ''), val(data, 'area_2_floor_area', ''), val(data, 'area_2_wall_area', '')],
  ].filter(r => r.some(Boolean));
  const extraLines = clean(data.additional_area_rows).split(/\s*\n\s*/).filter(Boolean);
  if (extraLines.length || clean(data.additional_dimensions) || clean(data.additional_floor_area) || clean(data.additional_wall_area)) {
    areaRows.push([extraLines.join('; ') || 'Additional Area', clean(data.additional_dimensions), clean(data.additional_floor_area), clean(data.additional_wall_area)]);
  }
  table(['AREA / ROOM', 'SIZE (L x W x H)', 'FLOOR AREA', 'WALL AREA'], areaRows.length ? areaRows : [['Not specified', '', '', '']], [130, 150, 100, 123], { size: 7.4, minRowH: 24 });
  paragraph(`Measurement note: ${val(data, 'measurement_note')}`, { size: 8.2 });

  section('C. Agreed Scope / Materials');
  table(['WORK / MATERIAL', 'REQUIREMENT / NOTE'], [
    ['Demolition & Civil work', val(data, 'scope_demolition_civil')],
    ['Wall & floor tiles', val(data, 'scope_tiles')],
    ['Waterproofing', val(data, 'scope_waterproofing')],
    ['Electrical and installation', val(data, 'scope_electrical')],
    ['Plumbing and CP fittings', val(data, 'scope_plumbing_cp')],
    ['Accessories, cleaning and handover', val(data, 'scope_accessories_handover')],
    ['Other inclusions / exclusions', val(data, 'scope_other_notes')],
  ], [190, 313], { size: 7.8, minRowH: 24 });

  section('D. Commercial Summary');
  table(['PARTICULARS', 'AMOUNT'], [
    ['Total before discount', val(data, 'subtotal_before_discount')],
    ['Discount', val(data, 'discount_amount')],
    ['Additional / add-on work', val(data, 'addon_amount')],
    ['Taxes / GST', val(data, 'tax_amount_or_inclusive_note')],
    Object.assign(['TOTAL PAYABLE PRICE', val(data, 'total_contract_value')], { __emphasize: true }),
  ], [350, 153], { size: 8.2 });
  paragraph(`Commercial note: ${val(data, 'commercial_notes')}`, { size: 8.2 });
  paragraph('The final approved quotation and any written variation shall govern in case of a difference between this summary and the approved quotation.', { size: 8.2 });

  section('Signature & Acceptance');
  paragraph('By signing below, the parties acknowledge that they have reviewed and understood this Agreement and Schedule A, subject to the final approved quotation and any written amendments approved by both parties.');
  const sigTop = y;
  ensure(150);
  const colW = (PAGE.width - PAGE.margin * 2 - 24) / 2;
  const left = PAGE.margin, right = PAGE.margin + colW + 24;
  page.drawText('CUSTOMER', { x: left, y: y - 10, size: 9, font: bold, color: C.navy });
  page.drawText('COMPANY - BRICKNBATH', { x: right, y: y - 10, size: 9, font: bold, color: C.navy });
  y -= 28;
  const signatureLines = [
    [`Name: ${val(data, 'customer_name')}`, `Authorized Representative: ${val(data, 'authorized_representative_name')}`],
    ['Signature: __________________________', 'Signature: __________________________'],
    ['Date: ______________________________', 'Date: ______________________________'],
    [`Contact: ${val(data, 'customer_phone')}`, 'Company Address: 2nd Floor, Jayadev Vihar, Plot No. 357/3471,'],
    ['', 'Nayapalli, Bhubaneswar, Odisha 751013'],
  ];
  for (const pair of signatureLines) {
    ensure(24);
    const l = wrap(pair[0], regular, 7.6, colW - 8);
    const r = wrap(pair[1], regular, 7.6, colW - 8);
    const h = Math.max(l.length, r.length) * 11 + 4;
    l.forEach((t, i) => page.drawText(t, { x: left, y: y - 8 - i * 11, size: 7.6, font: regular, color: C.ink }));
    r.forEach((t, i) => page.drawText(t, { x: right, y: y - 8 - i * 11, size: 7.6, font: regular, color: C.ink }));
    y -= h;
  }
  y -= 8;
  section('Document Control');
  paragraph(`Agreement Reference: ${val(data, 'agreement_reference_number')}`, { size: 8 });
  paragraph(`Prepared By: ${val(data, 'prepared_by')}`, { size: 8 });
  paragraph('Template Version: BNB-HRA-01 | Fixed company clauses and address are maintained in the master template.', { size: 8 });
  paragraph('IMPORTANT: This is an editable operational template based on the supplied Smarita Dash agreement. Have the final legal wording, cancellation terms, payment provisions and enforceability reviewed by your legal advisor before production use.', { size: 7.5, color: C.muted });

  // Add page footers after layout is complete. Footer is added to every page.
  footer();
  return Buffer.from(await pdf.save());
}

module.exports = { generateAgreementPdf };
