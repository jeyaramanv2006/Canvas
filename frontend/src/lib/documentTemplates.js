import { formatAppDate } from './utils';

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

export function formatINRPlain(val) {
  const num = Number(val) || 0;
  return '₹' + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatINRCompact(val) {
  const num = Number(val) || 0;
  return Number.isInteger(num)
    ? '₹' + num.toLocaleString('en-IN')
    : formatINRPlain(num);
}

export function numberToWordsIndian(num) {
  const nTotal = round2(num);
  const rupees = Math.floor(nTotal);
  const paise = Math.round((nTotal - rupees) * 100);
  if (rupees <= 0 && paise <= 0) return 'ZERO RUPEES ONLY';

  const ones = ['', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN', 'ELEVEN', 'TWELVE', 'THIRTEEN', 'FOURTEEN', 'FIFTEEN', 'SIXTEEN', 'SEVENTEEN', 'EIGHTEEN', 'NINETEEN'];
  const tens = ['', '', 'TWENTY', 'THIRTY', 'FORTY', 'FIFTY', 'SIXTY', 'SEVENTY', 'EIGHTY', 'NINETY'];

  const convertTwoDigits = (val) => {
    if (val < 20) return ones[val];
    const unit = val % 10;
    return tens[Math.floor(val / 10)] + (unit > 0 ? ' ' + ones[unit] : '');
  };

  const convertNumber = (n) => {
    let str = '';
    if (Math.floor(n / 10000000) > 0) {
      str += convertNumber(Math.floor(n / 10000000)) + ' CRORE ';
      n %= 10000000;
    }
    if (Math.floor(n / 100000) > 0) {
      str += convertTwoDigits(Math.floor(n / 100000)) + ' LAKH ';
      n %= 100000;
    }
    if (Math.floor(n / 1000) > 0) {
      str += convertTwoDigits(Math.floor(n / 1000)) + ' THOUSAND ';
      n %= 1000;
    }
    if (Math.floor(n / 100) > 0) {
      str += ones[Math.floor(n / 100)] + ' HUNDRED ';
      n %= 100;
    }
    if (n > 0) {
      if (str !== '') str += 'AND ';
      str += convertTwoDigits(n);
    }
    return str.trim();
  };

  const rupeeWords = rupees > 0 ? `${convertNumber(rupees)} RUPEES` : '';
  const paiseWords = paise > 0 ? `${convertTwoDigits(paise)} PAISE` : '';
  if (rupeeWords && paiseWords) return `${rupeeWords} AND ${paiseWords} ONLY`;
  return `${rupeeWords || paiseWords} ONLY`;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getParsedItems(rawItems) {
  if (Array.isArray(rawItems)) return rawItems;
  if (typeof rawItems === 'string') {
    try {
      const parsed = JSON.parse(rawItems);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

/**
 * Generates exact A4 HTML for Quotation, Proforma Invoice, and Tax Invoice
 * using pure table-based layouts for 1:1 preview and html2canvas PDF fidelity.
 */
export function buildSalesDocumentA4Html(doc, docType = 'quote') {
  if (!doc) return '';
  const type = docType === 'proforma_invoice' ? 'proforma'
    : (docType === 'quotation' || docType === 'quotes') ? 'quote'
    : (docType === 'invoices' ? 'invoice' : docType);

  const isQuote = type === 'quote';
  const isProforma = type === 'proforma';
  const isInvoice = type === 'invoice';

  const items = getParsedItems(doc.items);
  const placeOfSupply = doc.place_of_supply || doc.district || 'Tamil Nadu (33)';
  const isInterState = Boolean(doc.is_inter_state) || (
    placeOfSupply && !placeOfSupply.toLowerCase().includes('tamil nadu') && !placeOfSupply.includes('33')
  );

  const computedRows = items.map((it) => {
    const qty = Number(it.quantity ?? it.qty) || 0;
    const rate = Number(it.unit_rate ?? it.rate) || 0;
    const gst = Number(it.gst_rate ?? it.gstRate ?? 5);
    const amount = round2(it.amount ?? qty * rate);
    return {
      ...it,
      name: it.name || it.description || it.item_name || 'Item',
      hsn: it.hsn || it.hsnSac || '',
      size: it.size || '',
      unit: (it.unit || 'PRS').toUpperCase(),
      gst_rate: gst,
      quantity: qty,
      unit_rate: rate,
      amount
    };
  });

  const subtotal = round2(doc.subtotal != null ? doc.subtotal : computedRows.reduce((s, r) => s + r.amount, 0));
  const discount = round2(Math.min(Math.max(0, Number(doc.discount_amount) || 0), subtotal || Infinity));
  const extraCharges = round2(Math.max(0, Number(doc.extra_charges) || 0));
  const deliveryCharges = round2(Math.max(0, Number(doc.delivery_charges) || 0));

  let remainingDisc = discount;
  let totalCgst = 0;
  let totalSgst = 0;
  let totalIgst = 0;

  const finalRows = computedRows.map((r, idx) => {
    let alloc = 0;
    if (discount > 0 && subtotal > 0) {
      alloc = idx === computedRows.length - 1
        ? round2(remainingDisc)
        : round2((discount * r.amount) / subtotal);
      alloc = Math.min(alloc, r.amount);
      remainingDisc = round2(remainingDisc - alloc);
    }
    const netBase = round2(Math.max(0, r.amount - alloc));
    const cgst = isInterState ? 0 : round2((netBase * (r.gst_rate / 2)) / 100);
    const sgst = isInterState ? 0 : round2((netBase * (r.gst_rate / 2)) / 100);
    const igst = isInterState ? round2((netBase * r.gst_rate) / 100) : 0;
    totalCgst = round2(totalCgst + cgst);
    totalSgst = round2(totalSgst + sgst);
    totalIgst = round2(totalIgst + igst);
    const rowCgst = isInterState ? 0 : round2((r.amount * (r.gst_rate / 2)) / 100);
    const rowSgst = isInterState ? 0 : round2((r.amount * (r.gst_rate / 2)) / 100);
    const rowIgst = isInterState ? round2((r.amount * r.gst_rate) / 100) : 0;
    const rowTotal = round2(r.amount + rowCgst + rowSgst + rowIgst);
    return { ...r, cgst: rowCgst, sgst: rowSgst, igst: rowIgst, total: rowTotal };
  });

  if (doc.cgst_amount != null && !isInterState && discount === 0) totalCgst = round2(doc.cgst_amount);
  if (doc.sgst_amount != null && !isInterState && discount === 0) totalSgst = round2(doc.sgst_amount);
  if (doc.igst_amount != null && isInterState && discount === 0) totalIgst = round2(doc.igst_amount);

  const computedGrand = round2(Math.max(0, subtotal - discount) + extraCharges + deliveryCharges + totalCgst + totalSgst + totalIgst);
  const grandTotal = doc.grand_total != null ? round2(doc.grand_total) : computedGrand;
  const roundUp = round2(grandTotal - computedGrand);

  const docNo = doc.id || doc.doc_number || 'DOC-001';
  const docDate = formatAppDate(doc.doc_date || doc.date || doc.created_at || new Date());
  const dueDate = formatAppDate(doc.due_date || doc.valid_till || '');
  const termsText = doc.terms_and_conditions || doc.terms || (
    '1. Delivery charges are additional and will be charged as per distance and logistics.\n' +
    '2. 50% of the invoice value must be paid in advance before dispatch of goods.\n' +
    '3. Goods will be dispatched only after receipt of advance payment.\n' +
    '4. The remaining 50% balance is payable at the time of delivery / before unloading.\n' +
    '5. Any delay in payment may attract delivery hold or extra charges\n' +
    '6. ONCE SOLD WILL NOT BE TAKEN BACK'
  );
  const showSizeCol = finalRows.some(r => String(r.size || '').trim() !== '') || isQuote || isProforma || isInvoice;
  const showHsnCol = isProforma;

  const watermarkHtml = `
    <div style="position:absolute;top:220px;left:50%;margin-left:-180px;width:360px;height:360px;pointer-events:none;z-index:0;opacity:0.08;text-align:center;">
      <img src="/assets/murugan_logo.png" alt="Watermark" style="width:360px;height:360px;object-fit:contain;display:block;margin:0 auto;" />
    </div>
  `;

  const clientBlockHtml = `
    <div style="font-weight:700;color:#111827;font-size:12px;">${escapeHtml(doc.school_name || doc.billed_to_name || '—')}</div>
    ${doc.address ? `<div style="color:#374151;font-size:11px;white-space:pre-line;margin-top:2px;">${escapeHtml(doc.address)}</div>` : ''}
    ${doc.district ? `<div style="color:#374151;font-size:11px;margin-top:1px;">${escapeHtml(doc.district)}, Tamil Nadu, India</div>` : ''}
    ${doc.phone ? `<div style="color:#374151;font-size:11px;margin-top:2px;">Phone: ${escapeHtml(doc.phone)}</div>` : ''}
  `;

  const companyBlockHtml = `
    <div style="font-weight:700;color:#111827;font-size:12px;">MURUGAN ENTERPRISES</div>
    <div style="color:#374151;font-size:11px;margin-top:2px;line-height:1.45;">
      36/4, Ambasamudram to Tenkasi main road,<br/>
      ALWARKURICHI,<br/>
      Tamil Nadu, India - 627412
    </div>
    <div style="font-size:11px;margin-top:4px;color:#111827;">GSTIN: 33KRQPS6169P1ZE</div>
    <div style="font-size:11px;color:#111827;">PAN: KRQPS6169P</div>
    <div style="font-size:11px;color:#111827;">Phone: +91 90252 68869</div>
  `;

  const bankDetailsHtml = !doc.hide_bank_details ? `
    <div style="margin-top:12px;">
      <div style="font-weight:600;color:#374151;font-size:12px;margin-bottom:5px;">Bank Details</div>
      <table style="border-collapse:collapse;font-size:11px;color:#111827;">
        <tr><td style="color:#6b7280;padding:1.5px 22px 1.5px 0;">Account Name</td><td style="font-weight:600;">MURUGAN ENTERPRISES</td></tr>
        <tr><td style="color:#6b7280;padding:1.5px 22px 1.5px 0;">Account Number</td><td style="font-weight:600;">44909857955</td></tr>
        <tr><td style="color:#6b7280;padding:1.5px 22px 1.5px 0;">IFSC</td><td style="font-weight:600;">SBIN0002189</td></tr>
        <tr><td style="color:#6b7280;padding:1.5px 22px 1.5px 0;">Account Type</td><td style="font-weight:600;">Current</td></tr>
        <tr><td style="color:#6b7280;padding:1.5px 22px 1.5px 0;">Bank</td><td style="font-weight:600;">state bank of india</td></tr>
      </table>
    </div>
  ` : '';

  const tableHeaderBg = isProforma ? '#f3f4f6' : '#333333';
  const tableHeaderColor = isProforma ? '#111827' : '#ffffff';
  const tableHeaderBorder = isProforma ? 'border-top:1px solid #d1d5db;border-bottom:1px solid #d1d5db;' : '';

  const renderRows = () => {
    if (!finalRows.length) {
      return `<tr><td colspan="12" style="padding:14px;text-align:center;color:#6b7280;border-bottom:1px solid #e5e7eb;">No items recorded</td></tr>`;
    }
    return finalRows.map((item, idx) => {
      const hsnLabel = !isProforma && item.hsn ? ` <span style="color:#6b7280;font-weight:400;font-size:10px;">(HSN/SAC: ${escapeHtml(item.hsn)})</span>` : '';
      const groupRow = (doc.use_groups && (idx === 0 || (item.group_name || '') !== (finalRows[idx - 1].group_name || '')))
        ? `<tr style="background:#f9fafb;"><td colspan="12" style="padding:6px 8px;font-weight:700;font-size:10.5px;color:#111827;border-bottom:1px solid #e5e7eb;">${escapeHtml(item.group_name || 'GENERAL')}</td></tr>`
        : '';
      return groupRow + `
        <tr>
          <td style="padding:7px 5px;border-bottom:1px solid #e5e7eb;text-align:center;color:#4b5563;">${idx + 1}.</td>
          <td style="padding:7px 6px;border-bottom:1px solid #e5e7eb;font-weight:600;color:#111827;">${escapeHtml(item.name)}${hsnLabel}</td>
          ${showHsnCol ? `<td style="padding:7px 5px;border-bottom:1px solid #e5e7eb;text-align:center;color:#4b5563;">${escapeHtml(item.hsn || '')}</td>` : ''}
          ${showSizeCol ? `<td style="padding:7px 5px;border-bottom:1px solid #e5e7eb;text-align:center;color:#374151;">${escapeHtml(item.size || '')}</td>` : ''}
          <td style="padding:7px 5px;border-bottom:1px solid #e5e7eb;text-align:center;">${item.gst_rate}%</td>
          <td style="padding:7px 5px;border-bottom:1px solid #e5e7eb;text-align:center;">${item.quantity}</td>
          ${isProforma ? `<td style="padding:7px 5px;border-bottom:1px solid #e5e7eb;text-align:center;">${escapeHtml(item.unit)}</td>` : ''}
          <td style="padding:7px 5px;border-bottom:1px solid #e5e7eb;text-align:right;">${formatINRCompact(item.unit_rate)}</td>
          <td style="padding:7px 5px;border-bottom:1px solid #e5e7eb;text-align:right;">${formatINRPlain(item.amount)}</td>
          ${isInterState
            ? `<td style="padding:7px 5px;border-bottom:1px solid #e5e7eb;text-align:right;">${formatINRPlain(item.igst)}</td>`
            : `<td style="padding:7px 5px;border-bottom:1px solid #e5e7eb;text-align:right;">${formatINRPlain(item.cgst)}</td>
               <td style="padding:7px 5px;border-bottom:1px solid #e5e7eb;text-align:right;">${formatINRPlain(item.sgst)}</td>`
          }
          <td style="padding:7px 6px;border-bottom:1px solid #e5e7eb;text-align:right;font-weight:700;color:#111827;">${formatINRPlain(item.total)}</td>
        </tr>
      `;
    }).join('');
  };

  const headerHtml = isProforma ? `
    <table style="width:100%;border-collapse:collapse;margin-bottom:18px;">
      <tr>
        <td style="vertical-align:middle;">
          <img src="/assets/murugan_logo.png" alt="Murugan Enterprises" style="width:52px;height:52px;object-fit:contain;border-radius:9999px;display:block;" />
        </td>
        <td style="text-align:right;vertical-align:middle;">
          <h1 style="margin:0;font-size:26px;font-weight:500;color:#1f2937;font-family:Georgia,serif;">Proforma Invoice</h1>
        </td>
      </tr>
    </table>
    <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
      <tr>
        <td style="width:33%;vertical-align:top;padding-right:12px;">
          <div style="font-size:11px;color:#6b7280;margin-bottom:4px;">Billed By</div>
          ${companyBlockHtml}
        </td>
        <td style="width:34%;vertical-align:top;padding-right:12px;">
          <div style="font-size:11px;color:#6b7280;margin-bottom:4px;">Billed To</div>
          ${clientBlockHtml}
        </td>
        <td style="width:33%;vertical-align:top;">
          <div style="font-size:11px;color:#6b7280;margin-bottom:4px;">Invoice Details</div>
          <table style="border-collapse:collapse;font-size:11px;width:100%;">
            <tr><td style="color:#6b7280;padding:1.5px 8px 1.5px 0;">Invoice No</td><td style="font-weight:600;color:#111827;">${escapeHtml(docNo)}</td></tr>
            <tr><td style="color:#6b7280;padding:1.5px 8px 1.5px 0;">Invoice Date</td><td style="font-weight:600;color:#111827;">${escapeHtml(docDate)}</td></tr>
            ${dueDate ? `<tr><td style="color:#6b7280;padding:1.5px 8px 1.5px 0;">Due Date</td><td style="font-weight:600;color:#111827;">${escapeHtml(dueDate)}</td></tr>` : ''}
            <tr><td style="color:#6b7280;padding:1.5px 8px 1.5px 0;">Country of Supply</td><td style="font-weight:600;color:#111827;">India</td></tr>
            <tr><td style="color:#6b7280;padding:1.5px 8px 1.5px 0;">Place of Supply</td><td style="font-weight:600;color:#111827;">${escapeHtml(placeOfSupply)}</td></tr>
          </table>
        </td>
      </tr>
    </table>
  ` : `
    <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
      <tr>
        <td style="vertical-align:top;">
          <h1 style="margin:0 0 8px 0;font-size:22px;font-weight:600;color:#111827;letter-spacing:-0.01em;">
            ${isQuote ? 'QUOTATION' : 'Invoice'}
          </h1>
          <table style="border-collapse:collapse;font-size:11px;">
            <tr>
              <td style="color:#6b7280;padding:2px 20px 2px 0;">${isQuote ? 'Quotation No' : 'Invoice No'}</td>
              <td style="font-weight:700;color:#111827;">${escapeHtml(docNo)}</td>
            </tr>
            <tr>
              <td style="color:#6b7280;padding:2px 20px 2px 0;">${isQuote ? 'Quotation Date' : 'Invoice Date'}</td>
              <td style="font-weight:700;color:#111827;">${escapeHtml(docDate)}</td>
            </tr>
            ${dueDate ? `
              <tr>
                <td style="color:#6b7280;padding:2px 20px 2px 0;">${isQuote ? 'Valid Till Date' : 'Due Date'}</td>
                <td style="font-weight:700;color:#111827;">${escapeHtml(dueDate)}</td>
              </tr>
            ` : ''}
          </table>
        </td>
        <td style="text-align:right;vertical-align:top;">
          <img src="/assets/murugan_logo.png" alt="Murugan Enterprises" style="width:58px;height:58px;object-fit:contain;border-radius:9999px;display:inline-block;" />
        </td>
      </tr>
    </table>
    <table style="width:100%;border-collapse:collapse;margin-bottom:12px;">
      <tr>
        <td style="width:50%;vertical-align:top;padding-right:16px;">
          <div style="font-size:12px;color:#4b5563;margin-bottom:4px;">${isQuote ? 'Quotation From' : 'Billed By'}</div>
          ${companyBlockHtml}
        </td>
        <td style="width:50%;vertical-align:top;padding-left:16px;">
          <div style="font-size:12px;color:#4b5563;margin-bottom:4px;">${isQuote ? 'Quotation For' : 'Billed To'}</div>
          ${clientBlockHtml}
        </td>
      </tr>
    </table>
    <table style="width:100%;border-collapse:collapse;font-size:11px;color:#374151;margin-bottom:8px;">
      <tr>
        <td style="width:50%;text-align:center;padding:4px 0;">Country of Supply: <strong style="color:#111827;">India</strong></td>
        <td style="width:50%;text-align:center;padding:4px 0;">Place of Supply: <strong style="color:#111827;">${escapeHtml(placeOfSupply)}</strong></td>
      </tr>
    </table>
  `;

  const totalsRowsHtml = `
    <table style="width:235px;border-collapse:collapse;font-size:11.5px;margin-left:auto;">
      <tr>
        <td style="color:#374151;padding:3px 0;">Amount</td>
        <td style="text-align:right;font-weight:600;color:#111827;padding:3px 0;">${formatINRPlain(subtotal)}</td>
      </tr>
      ${isInterState ? `
        <tr>
          <td style="color:#374151;padding:3px 0;">IGST</td>
          <td style="text-align:right;font-weight:600;color:#111827;padding:3px 0;">${formatINRPlain(totalIgst)}</td>
        </tr>
      ` : `
        <tr>
          <td style="color:#374151;padding:3px 0;">CGST</td>
          <td style="text-align:right;font-weight:600;color:#111827;padding:3px 0;">${formatINRPlain(totalCgst)}</td>
        </tr>
        <tr>
          <td style="color:#374151;padding:3px 0;">SGST</td>
          <td style="text-align:right;font-weight:600;color:#111827;padding:3px 0;">${formatINRPlain(totalSgst)}</td>
        </tr>
      `}
      ${extraCharges > 0 ? `
        <tr>
          <td style="color:#374151;padding:3px 0;">${isProforma ? 'EXTRA CHARGES' : 'Extra Charges'}</td>
          <td style="text-align:right;font-weight:600;color:#111827;padding:3px 0;">${formatINRPlain(extraCharges)}</td>
        </tr>
      ` : ''}
      ${deliveryCharges > 0 ? `
        <tr>
          <td style="color:#374151;padding:3px 0;">${isProforma ? 'DELIVERY CHARGES' : 'Delivery Charges'}</td>
          <td style="text-align:right;font-weight:600;color:#111827;padding:3px 0;">${formatINRPlain(deliveryCharges)}</td>
        </tr>
      ` : ''}
      ${discount > 0 ? `
        <tr>
          <td style="color:#374151;padding:3px 0;">Discounts</td>
          <td style="text-align:right;font-weight:600;color:#111827;padding:3px 0;">(${formatINRPlain(discount)})</td>
        </tr>
      ` : ''}
      ${Math.abs(roundUp) >= 0.01 ? `
        <tr>
          <td style="color:#374151;padding:3px 0;">Round Up</td>
          <td style="text-align:right;font-weight:600;color:#111827;padding:3px 0;">${formatINRPlain(roundUp)}</td>
        </tr>
      ` : ''}
      ${isProforma ? `
        <tr>
          <td colspan="2" style="padding-top:6px;">
            <table style="width:100%;border-collapse:collapse;background:#1d74b8;color:#ffffff;">
              <tr>
                <td style="padding:8px 10px;font-size:14px;font-weight:700;">Total (INR)</td>
                <td style="padding:8px 10px;text-align:right;font-size:14px;font-weight:700;">${formatINRPlain(grandTotal)}</td>
              </tr>
            </table>
          </td>
        </tr>
      ` : `
        <tr>
          <td style="padding:8px 0;border-top:1.5px solid #111827;border-bottom:1.5px solid #111827;font-size:14px;font-weight:700;color:#111827;">Total (INR)</td>
          <td style="padding:8px 0;text-align:right;border-top:1.5px solid #111827;border-bottom:1.5px solid #111827;font-size:14px;font-weight:700;color:#111827;">${formatINRPlain(grandTotal)}</td>
        </tr>
      `}
    </table>
  `;

  return `
    <div style="position:relative;font-family:Inter,Arial,Helvetica,sans-serif;color:#111827;background:#ffffff;padding:22px 24px;width:710px;max-width:100%;box-sizing:border-box;font-size:11px;line-height:1.45;overflow:hidden;">
      ${watermarkHtml}
      <div style="position:relative;z-index:1;">
        ${headerHtml}

        <table style="width:100%;border-collapse:collapse;font-size:10.5px;margin-bottom:14px;${isProforma ? 'border:1px solid #e5e7eb;' : ''}">
          <thead>
            <tr style="background:${tableHeaderBg};color:${tableHeaderColor};${tableHeaderBorder}">
              <th style="padding:7px 5px;text-align:center;font-weight:600;width:26px;">#</th>
              <th style="padding:7px 6px;text-align:left;font-weight:600;">Item</th>
              ${showHsnCol ? `<th style="padding:7px 5px;text-align:center;font-weight:600;">HSN/SAC</th>` : ''}
              ${showSizeCol ? `<th style="padding:7px 5px;text-align:center;font-weight:600;">${isProforma ? 'Size' : 'SIZE'}</th>` : ''}
              <th style="padding:7px 5px;text-align:center;font-weight:600;">GST Rate</th>
              <th style="padding:7px 5px;text-align:center;font-weight:600;">Quantity</th>
              ${isProforma ? `<th style="padding:7px 5px;text-align:center;font-weight:600;">Unit</th>` : ''}
              <th style="padding:7px 5px;text-align:right;font-weight:600;">Rate</th>
              <th style="padding:7px 5px;text-align:right;font-weight:600;">Amount</th>
              ${isInterState
                ? `<th style="padding:7px 5px;text-align:right;font-weight:600;">IGST</th>`
                : `<th style="padding:7px 5px;text-align:right;font-weight:600;">CGST</th>
                   <th style="padding:7px 5px;text-align:right;font-weight:600;">SGST</th>`
              }
              <th style="padding:7px 6px;text-align:right;font-weight:600;">Total</th>
            </tr>
          </thead>
          <tbody>${renderRows()}</tbody>
        </table>

        <table style="width:100%;border-collapse:collapse;margin-top:8px;">
          <tr>
            <td style="vertical-align:top;padding-right:20px;">
              ${isInvoice ? `
                <div style="font-size:11px;color:#111827;margin-bottom:8px;line-height:1.45;">
                  Total (in words) : ${escapeHtml(numberToWordsIndian(grandTotal))}
                </div>
              ` : ''}
              ${(isProforma || isInvoice) ? bankDetailsHtml : ''}
            </td>
            <td style="width:240px;vertical-align:top;">
              ${totalsRowsHtml}
            </td>
          </tr>
        </table>

        ${(isQuote || isInvoice) && termsText ? `
          <div style="margin-top:18px;">
            <div style="font-size:12px;color:#374151;font-weight:600;margin-bottom:4px;">Terms and Conditions</div>
            <div style="font-size:10.5px;color:#111827;white-space:pre-line;line-height:1.5;">${escapeHtml(termsText)}</div>
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

/**
 * Generates exact A4 HTML for Purchase Bill using pure table layouts
 * so colored cards, columns, and spacing render 1:1 in preview and PDF.
 */
export function buildPurchaseBillA4Html(bill, vendorsList = []) {
  if (!bill) return '';
  const vendor = (vendorsList || []).find(
    v => v.id === (bill.vendorId || bill.vendor_id) ||
         (v.name || '').toLowerCase() === (bill.vendorName || bill.vendor_name || '').toLowerCase()
  ) || {};

  const taxType = bill.tax_type || bill.taxType || 'IGST';
  const isIgst = taxType !== 'CGST_SGST';
  const countryOfSupply = bill.country_of_supply || bill.countryOfSupply || 'India';
  const placeOfSupply = bill.place_of_supply || bill.placeOfSupply || 'Tamil Nadu (33)';
  const invoiceNo = bill.invoiceNumber || bill.invoice_number || '';
  const purchaseNo = bill.id || 'NEW';
  const purchaseDate = formatAppDate(bill.expenseDate || bill.expense_date || new Date());
  const dueDate = formatAppDate(bill.dueDate || bill.due_date || '');
  const vendorName = bill.vendorName || bill.vendor_name || '-';

  const groups = Array.isArray(bill.groups) ? bill.groups : [];
  const hasRealGroups = groups.length > 1 || (groups.length === 1 && groups[0].name && groups[0].name !== 'ITEMS');

  const allItems = groups.flatMap(g => g.items || []);
  const itemAmts = allItems.map(it => {
    const qty = Number(it.qty ?? it.quantity) || 0;
    const rate = Number(it.rate ?? it.unit_rate) || 0;
    const gst = Number(it.gstRate ?? it.gst_rate ?? 5);
    return { amount: round2(it.amount ?? qty * rate), gst };
  });
  const computedSub = round2(itemAmts.reduce((s, r) => s + r.amount, 0));
  const discount = round2(Math.min(Math.max(0, Number(bill.discount_amount) || 0), computedSub || Infinity));
  const extraCharges = round2(Math.max(0, Number(bill.extra_charges) || 0));

  let remDisc = discount;
  let computedTax = 0;
  itemAmts.forEach((r, idx) => {
    let alloc = 0;
    if (discount > 0 && computedSub > 0) {
      alloc = idx === itemAmts.length - 1 ? round2(remDisc) : round2((discount * r.amount) / computedSub);
      alloc = Math.min(alloc, r.amount);
      remDisc = round2(remDisc - alloc);
    }
    const net = round2(Math.max(0, r.amount - alloc));
    computedTax = round2(computedTax + round2((net * r.gst) / 100));
  });

  const finalSubtotal = bill.subtotal != null ? round2(bill.subtotal) : computedSub;
  const finalTax = bill.taxTotal != null ? round2(bill.taxTotal) : (bill.tax_total != null ? round2(bill.tax_total) : computedTax);
  const finalGrand = bill.amount != null ? round2(bill.amount) : round2(Math.max(0, finalSubtotal - discount) + finalTax + extraCharges);
  const amountPaid = round2(bill.amountPaid ?? bill.amount_paid ?? 0);
  const dueAmount = bill.dueAmount != null
    ? round2(bill.dueAmount)
    : (bill.due_amount != null ? round2(bill.due_amount) : round2(Math.max(0, finalGrand - amountPaid)));

  const renderGroupSection = (group) => {
    const gItems = Array.isArray(group.items) ? group.items : [];
    let gQty = 0;
    let gAmount = 0;
    let gTotal = 0;

    const itemRows = gItems.map((item, idx) => {
      const qty = Number(item.qty ?? item.quantity) || 0;
      const rate = Number(item.rate ?? item.unit_rate) || 0;
      const gst = Number(item.gstRate ?? item.gst_rate ?? 5);
      const amt = item.amount != null ? round2(item.amount) : round2(qty * rate);
      const tax = item.tax != null ? round2(item.tax) : round2(amt * (gst / 100));
      const tot = item.total != null ? round2(item.total) : round2(amt + tax);

      gQty += qty;
      gAmount = round2(gAmount + amt);
      gTotal = round2(gTotal + tot);

      const itemName = escapeHtml(item.name || item.description || 'Item');
      const hsnLabel = item.hsn ? ` <span style="color:#6b7280;font-weight:400;font-size:9.5px;">(HSN/SAC: ${escapeHtml(item.hsn)})</span>` : '';
      const descHtml = item.item_description ? `<div style="font-size:9.5px;color:#4b5563;margin-top:2px;">${escapeHtml(item.item_description)}</div>` : '';

      return `
        <tr style="background:${idx % 2 === 1 ? '#faf9ff' : '#ffffff'};">
          <td style="padding:7px 4px;border-bottom:1px solid #ede9fe;text-align:center;color:#4b5563;vertical-align:top;">${idx + 1}.</td>
          <td style="padding:7px 6px;border-bottom:1px solid #ede9fe;font-weight:600;color:#111827;vertical-align:top;word-break:break-word;">
            ${itemName}${hsnLabel}${descHtml}
          </td>
          <td style="padding:7px 4px;border-bottom:1px solid #ede9fe;text-align:center;color:#374151;vertical-align:top;">${escapeHtml(item.size || '')}</td>
          <td style="padding:7px 4px;border-bottom:1px solid #ede9fe;text-align:center;color:#111827;vertical-align:top;">${gst}%</td>
          <td style="padding:7px 4px;border-bottom:1px solid #ede9fe;text-align:center;color:#111827;vertical-align:top;">${qty}</td>
          <td style="padding:7px 4px;border-bottom:1px solid #ede9fe;text-align:center;color:#374151;vertical-align:top;">${escapeHtml((item.unit || 'PRS').toUpperCase())}</td>
          <td style="padding:7px 4px;border-bottom:1px solid #ede9fe;text-align:right;color:#111827;vertical-align:top;">${formatINRCompact(rate)}</td>
          <td style="padding:7px 4px;border-bottom:1px solid #ede9fe;text-align:right;color:#111827;vertical-align:top;">${formatINRPlain(amt)}</td>
          <td style="padding:7px 4px;border-bottom:1px solid #ede9fe;text-align:right;color:#111827;vertical-align:top;">${formatINRPlain(tax)}</td>
          <td style="padding:7px 6px;border-bottom:1px solid #ede9fe;text-align:right;font-weight:700;color:#111827;vertical-align:top;">${formatINRPlain(tot)}</td>
        </tr>
      `;
    }).join('');

    const groupHeader = hasRealGroups
      ? `<tr style="background:#f5f3ff;"><td colspan="10" style="padding:6px 8px;font-weight:700;font-size:10.5px;color:#111827;border-bottom:1px solid #ddd6fe;text-transform:uppercase;">${escapeHtml(group.name || 'ITEMS')}</td></tr>`
      : '';

    const groupSubtotal = hasRealGroups ? `
      <tr style="background:#faf9ff;font-weight:700;">
        <td style="padding:7px 4px;border-bottom:1px solid #ddd6fe;"></td>
        <td style="padding:7px 6px;border-bottom:1px solid #ddd6fe;color:#111827;">Sub total</td>
        <td style="padding:7px 4px;border-bottom:1px solid #ddd6fe;"></td>
        <td style="padding:7px 4px;border-bottom:1px solid #ddd6fe;"></td>
        <td style="padding:7px 4px;border-bottom:1px solid #ddd6fe;text-align:center;color:#111827;">${gQty}</td>
        <td style="padding:7px 4px;border-bottom:1px solid #ddd6fe;"></td>
        <td style="padding:7px 4px;border-bottom:1px solid #ddd6fe;"></td>
        <td style="padding:7px 4px;border-bottom:1px solid #ddd6fe;text-align:right;color:#111827;">${formatINRPlain(gAmount)}</td>
        <td style="padding:7px 4px;border-bottom:1px solid #ddd6fe;"></td>
        <td style="padding:7px 6px;border-bottom:1px solid #ddd6fe;text-align:right;color:#111827;">${formatINRPlain(gTotal)}</td>
      </tr>
    ` : '';

    return groupHeader + itemRows + groupSubtotal;
  };

  const rowsHtml = groups.length > 0 && allItems.length > 0
    ? groups.map(renderGroupSection).join('')
    : `<tr><td colspan="10" style="padding:14px;text-align:center;color:#6b7280;">No itemized breakdown recorded</td></tr>`;

  const vendorAddressLines = [
    vendor.address || '',
    [vendor.city, vendor.state, vendor.country || 'India'].filter(Boolean).join(', ')
  ].filter(Boolean).map(escapeHtml).join('<br/>');

  return `
    <div style="font-family:Inter,Arial,Helvetica,sans-serif;color:#111827;background:#ffffff;padding:22px 24px;width:710px;max-width:100%;box-sizing:border-box;font-size:11px;line-height:1.45;">
      <div style="margin-bottom:14px;">
        <h1 style="margin:0 0 8px 0;font-size:24px;font-weight:600;color:#6d4aff;letter-spacing:-0.02em;">Purchase</h1>
        <table style="border-collapse:collapse;font-size:11px;">
          ${invoiceNo ? `<tr><td style="color:#6b7280;padding:1.5px 22px 1.5px 0;">Invoice No</td><td style="font-weight:700;color:#111827;">${escapeHtml(invoiceNo)}</td></tr>` : ''}
          <tr><td style="color:#6b7280;padding:1.5px 22px 1.5px 0;">Purchase No</td><td style="font-weight:700;color:#111827;">${escapeHtml(purchaseNo)}</td></tr>
          <tr><td style="color:#6b7280;padding:1.5px 22px 1.5px 0;">Purchase Date</td><td style="font-weight:700;color:#111827;">${escapeHtml(purchaseDate)}</td></tr>
          ${dueDate ? `<tr><td style="color:#6b7280;padding:1.5px 22px 1.5px 0;">Due Date</td><td style="font-weight:700;color:#111827;">${escapeHtml(dueDate)}</td></tr>` : ''}
        </table>
      </div>

      <table style="width:100%;border-collapse:separate;border-spacing:10px 0;margin:0 -10px 12px -10px;">
        <tr>
          <td style="width:50%;background:#f5f3ff;border-radius:8px;padding:12px 14px;vertical-align:top;">
            <div style="font-size:13px;font-weight:600;color:#6d4aff;margin-bottom:5px;">Billed By</div>
            <div style="font-weight:700;color:#111827;font-size:12px;">${escapeHtml(vendorName)}</div>
            ${vendorAddressLines ? `<div style="color:#374151;font-size:10.5px;margin-top:2px;">${vendorAddressLines}</div>` : ''}
            ${vendor.gstin ? `<div style="font-size:10.5px;margin-top:3px;"><strong>GSTIN:</strong> ${escapeHtml(vendor.gstin)}</div>` : ''}
            ${vendor.pan ? `<div style="font-size:10.5px;margin-top:1px;"><strong>PAN:</strong> ${escapeHtml(vendor.pan)}</div>` : ''}
          </td>
          <td style="width:50%;background:#f5f3ff;border-radius:8px;padding:12px 14px;vertical-align:top;">
            <div style="font-size:13px;font-weight:600;color:#6d4aff;margin-bottom:5px;">Billed To</div>
            <div style="font-weight:700;color:#111827;font-size:12px;">MURUGAN ENTERPRISES</div>
            <div style="color:#374151;font-size:10.5px;margin-top:2px;">
              36/4, Ambasamudram to Tenkasi main road,<br/>
              ALWARKURICHI,<br/>
              Tamil Nadu, India - 627412
            </div>
            <div style="font-size:10.5px;margin-top:3px;"><strong>GSTIN:</strong> 33KRQPS6169P1ZE</div>
            <div style="font-size:10.5px;margin-top:1px;"><strong>PAN:</strong> KRQPS6169P</div>
            <div style="font-size:10.5px;margin-top:1px;"><strong>Phone:</strong> +91 90252 68869</div>
          </td>
        </tr>
      </table>

      <table style="width:100%;border-collapse:collapse;font-size:11px;color:#374151;margin-bottom:8px;">
        <tr>
          <td style="width:50%;text-align:center;padding:4px 0;">Country of Supply: <strong style="color:#111827;">${escapeHtml(countryOfSupply)}</strong></td>
          <td style="width:50%;text-align:center;padding:4px 0;">Place of Supply: <strong style="color:#111827;">${escapeHtml(placeOfSupply)}</strong></td>
        </tr>
      </table>

      <table style="width:100%;border-collapse:collapse;font-size:10px;margin-bottom:14px;table-layout:fixed;">
        <thead>
          <tr style="background:#6d4aff;color:#ffffff;">
            <th style="padding:8px 4px;text-align:center;font-weight:600;width:24px;">#</th>
            <th style="padding:8px 6px;text-align:left;font-weight:600;width:165px;">Item</th>
            <th style="padding:8px 4px;text-align:center;font-weight:600;width:44px;">SIZE</th>
            <th style="padding:8px 4px;text-align:center;font-weight:600;width:46px;">GST Rate</th>
            <th style="padding:8px 4px;text-align:center;font-weight:600;width:46px;">Quantity</th>
            <th style="padding:8px 4px;text-align:center;font-weight:600;width:36px;">Unit</th>
            <th style="padding:8px 4px;text-align:right;font-weight:600;width:54px;">Rate</th>
            <th style="padding:8px 4px;text-align:right;font-weight:600;width:68px;">Amount</th>
            <th style="padding:8px 4px;text-align:right;font-weight:600;width:58px;">${isIgst ? 'IGST' : 'GST'}</th>
            <th style="padding:8px 6px;text-align:right;font-weight:600;width:72px;">Total</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>

      <table style="width:100%;border-collapse:collapse;">
        <tr>
          <td></td>
          <td style="width:240px;">
            <table style="width:100%;border-collapse:collapse;font-size:11.5px;">
              <tr>
                <td style="color:#374151;padding:3px 0;">Amount</td>
                <td style="text-align:right;font-weight:600;padding:3px 0;">${formatINRPlain(finalSubtotal)}</td>
              </tr>
              ${discount > 0 ? `
                <tr>
                  <td style="color:#374151;padding:3px 0;">Discount</td>
                  <td style="text-align:right;font-weight:600;padding:3px 0;">(${formatINRPlain(discount)})</td>
                </tr>
              ` : ''}
              ${extraCharges > 0 ? `
                <tr>
                  <td style="color:#374151;padding:3px 0;">Extra Charges</td>
                  <td style="text-align:right;font-weight:600;padding:3px 0;">${formatINRPlain(extraCharges)}</td>
                </tr>
              ` : ''}
              ${isIgst ? `
                <tr>
                  <td style="color:#374151;padding:3px 0;">IGST</td>
                  <td style="text-align:right;font-weight:600;padding:3px 0;">${formatINRPlain(finalTax)}</td>
                </tr>
              ` : `
                <tr>
                  <td style="color:#374151;padding:3px 0;">CGST</td>
                  <td style="text-align:right;font-weight:600;padding:3px 0;">${formatINRPlain(finalTax / 2)}</td>
                </tr>
                <tr>
                  <td style="color:#374151;padding:3px 0;">SGST</td>
                  <td style="text-align:right;font-weight:600;padding:3px 0;">${formatINRPlain(finalTax / 2)}</td>
                </tr>
              `}
              <tr>
                <td style="padding:8px 0;border-top:1.5px solid #111827;border-bottom:1.5px solid #111827;font-size:14px;font-weight:700;">Total (INR)</td>
                <td style="padding:8px 0;text-align:right;border-top:1.5px solid #111827;border-bottom:1.5px solid #111827;font-size:14px;font-weight:700;">${formatINRPlain(finalGrand)}</td>
              </tr>
              ${(amountPaid > 0 || dueAmount > 0) ? `
                <tr>
                  <td style="padding:5px 0 2px 0;font-size:11px;color:#374151;">Amount Paid</td>
                  <td style="padding:5px 0 2px 0;text-align:right;font-size:11px;color:#374151;">(${formatINRPlain(amountPaid)})</td>
                </tr>
                <tr>
                  <td style="padding:2px 0;font-size:11px;color:#111827;font-weight:600;">Due Amount</td>
                  <td style="padding:2px 0;text-align:right;font-size:11px;color:#111827;font-weight:600;">${formatINRPlain(dueAmount)}</td>
                </tr>
              ` : ''}
            </table>
          </td>
        </tr>
      </table>
    </div>
  `;
}
