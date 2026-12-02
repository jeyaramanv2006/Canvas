import { formatAppDate } from './utils.js';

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

const DEFAULT_TERMS_TEXT =
  '1. Delivery charges are additional and will be charged as per distance and logistics.\n' +
  '2. 50% of the invoice value must be paid in advance before dispatch of goods.\n' +
  '3. Goods will be dispatched only after receipt of advance payment.\n' +
  '4. The remaining 50% balance is payable at the time of delivery / before unloading.\n' +
  '5. Any delay in payment may attract delivery hold or extra charges\n' +
  '6. ONCE SOLD WILL NOT BE TAKEN BACK';

/**
 * Normalizes Quotation, Proforma Invoice, and Tax Invoice fields and line-item
 * GST calculations so HTML print and pdfmake vector PDFs share a single source of truth.
 */
function prepareSalesDocumentData(doc, docType = 'quote') {
  const type = docType === 'proforma_invoice' ? 'proforma'
    : (docType === 'quotation' || docType === 'quotes') ? 'quote'
    : (docType === 'invoices' ? 'invoice' : docType);

  const isQuote = type === 'quote';
  const isProforma = type === 'proforma';
  const isInvoice = type === 'invoice';

  const items = getParsedItems(doc.items);
  const countryOfSupply = String(doc.country_of_supply || doc.countryOfSupply || 'India').trim() || 'India';
  const placeOfSupply = String(doc.place_of_supply || doc.placeOfSupply || doc.district || 'Tamil Nadu (33)').trim() || 'Tamil Nadu (33)';
  const isInterState = (doc.is_inter_state !== undefined && doc.is_inter_state !== null)
    ? (doc.is_inter_state === true || doc.is_inter_state === 1 || doc.is_inter_state === '1' || doc.is_inter_state === 'true')
    : Boolean(placeOfSupply && !placeOfSupply.toLowerCase().includes('tamil nadu') && !placeOfSupply.includes('33'));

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
  const dueDate = formatAppDate(doc.due_date || doc.valid_until || doc.valid_till || '');

  const rawTerms = doc.terms_and_conditions !== undefined ? doc.terms_and_conditions : (doc.terms !== undefined ? doc.terms : DEFAULT_TERMS_TEXT);
  const termsText = String(rawTerms || '').replace(/^(\d+)\.\s+\1\.\s+/gm, '$1. ').trim();

  const paidAmount = round2(doc.paid_amount ?? doc.amount_paid ?? 0);
  const balanceDue = round2(doc.outstanding_balance ?? doc.pending_balance ?? Math.max(0, grandTotal - paidAmount));

  // Deduplicate repeated state/country lines in client address
  const rawAddr = String(doc.address || '').trim();
  const cleanAddr = rawAddr
    .replace(/(,?\s*Tamil Nadu,\s*India)+/gi, ', Tamil Nadu, India')
    .replace(/^,\s*/, '')
    .trim();
  const addrLower = cleanAddr.toLowerCase();
  const districtClean = String(doc.district || '')
    .replace(/(,?\s*Tamil Nadu,\s*India)+/gi, ', Tamil Nadu, India')
    .replace(/^,\s*/, '')
    .trim();
  const districtHasLocation = /tamil nadu|india|karnataka|kerala|andhra|telangana|maharashtra|delhi/i.test(districtClean);
  const districtLine = districtClean
    ? (districtHasLocation ? districtClean : `${districtClean}, Tamil Nadu, India`)
    : '';
  const showDistrictLine = Boolean(
    districtClean &&
    !addrLower.includes(districtClean.toLowerCase()) &&
    !(districtClean.toLowerCase() === 'tamil nadu, india' && (addrLower.includes('tamil nadu') || addrLower.includes('india')))
  );
  const clientAddressDisplay = [
    cleanAddr,
    showDistrictLine ? districtLine : ''
  ].filter(Boolean).join('\n');

  return {
    type,
    isQuote,
    isProforma,
    isInvoice,
    countryOfSupply,
    placeOfSupply,
    isInterState,
    finalRows,
    subtotal,
    discount,
    extraCharges,
    deliveryCharges,
    totalCgst,
    totalSgst,
    totalIgst,
    grandTotal,
    roundUp,
    paidAmount,
    balanceDue,
    clientAddressDisplay,
    docNo,
    docDate,
    dueDate,
    termsText
  };
}

/**
 * Generates clean, minimal A4 HTML for Quotation, Proforma Invoice, and Tax Invoice
 * matching the reference layout and full A4 proportions for preview and printing.
 */
export function buildSalesDocumentA4Html(doc, docType = 'quote') {
  if (!doc) return '';
  const data = prepareSalesDocumentData(doc, docType);
  const {
    isQuote, isProforma, isInvoice, countryOfSupply, placeOfSupply, isInterState,
    finalRows, subtotal, discount, extraCharges, deliveryCharges,
    totalCgst, totalSgst, totalIgst, grandTotal, roundUp,
    paidAmount, balanceDue, clientAddressDisplay,
    docNo, docDate, dueDate, termsText
  } = data;

  const logoSrc = '/assets/logo_printing_crop.png';

  const watermarkHtml = `
    <div style="position:absolute;top:290px;left:50%;margin-left:-170px;width:340px;height:340px;pointer-events:none;z-index:0;opacity:0.07;text-align:center;">
      <img src="${logoSrc}" alt="Watermark" style="width:340px;height:340px;object-fit:contain;display:block;margin:0 auto;" />
    </div>
  `;

  const clientBlockHtml = `
    <div style="font-weight:700;color:#111827;font-size:12.5px;margin-bottom:4px;">${escapeHtml(doc.school_name || doc.billed_to_name || '—')}</div>
    ${clientAddressDisplay ? `<div style="color:#4B5563;font-size:11px;white-space:pre-line;line-height:1.55;">${escapeHtml(clientAddressDisplay)}</div>` : ''}
    ${doc.gstin ? `<div style="font-size:11px;margin-top:4px;color:#1F2937;"><strong>GSTIN:</strong> ${escapeHtml(doc.gstin)}</div>` : ''}
    ${doc.phone ? `<div style="color:#1F2937;font-size:11px;margin-top:4px;"><strong>Phone:</strong> ${escapeHtml(doc.phone)}</div>` : ''}
  `;

  const companyBlockHtml = `
    <div style="font-weight:700;color:#111827;font-size:12.5px;margin-bottom:4px;">MURUGAN ENTERPRISES</div>
    <div style="color:#4B5563;font-size:11px;line-height:1.55;">
      36/4, Ambasamudram to Tenkasi main road,<br/>
      ALWARKURICHI,<br/>
      Tamil Nadu, India - 627412
    </div>
    <div style="font-size:11px;margin-top:5px;color:#1F2937;"><strong>GSTIN:</strong> 33KRQPS6169P1ZE</div>
    <div style="font-size:11px;margin-top:2px;color:#1F2937;"><strong>PAN:</strong> KRQPS6169P</div>
    <div style="font-size:11px;margin-top:2px;color:#1F2937;"><strong>Phone:</strong> +91 90252 68869</div>
  `;

  const bankDetailsHtml = !doc.hide_bank_details ? `
    <div class="no-break" style="margin-top:16px;">
      <div style="font-weight:700;color:#1F2937;font-size:12px;margin-bottom:6px;">Bank Details</div>
      <table style="border-collapse:collapse;font-size:11px;color:#1F2937;">
        <tr><td style="color:#6B7280;padding:2.5px 24px 2.5px 0;">Account Name</td><td style="font-weight:600;">MURUGAN ENTERPRISES</td></tr>
        <tr><td style="color:#6B7280;padding:2.5px 24px 2.5px 0;">Account Number</td><td style="font-weight:600;">44909857955</td></tr>
        <tr><td style="color:#6B7280;padding:2.5px 24px 2.5px 0;">IFSC</td><td style="font-weight:600;">SBIN0002189</td></tr>
        <tr><td style="color:#6B7280;padding:2.5px 24px 2.5px 0;">Account Type</td><td style="font-weight:600;">Current</td></tr>
        <tr><td style="color:#6B7280;padding:2.5px 24px 2.5px 0;">Bank</td><td style="font-weight:600;">state bank of india</td></tr>
      </table>
    </div>
  ` : '';

  const docTitleLabel = isQuote ? 'QUOTATION' : isProforma ? 'Proforma Invoice' : 'Invoice';
  const noLabel = isQuote ? 'Quotation No' : 'Invoice No';
  const dateLabel = isQuote ? 'Quotation Date' : 'Invoice Date';
  const dueLabel = isQuote ? 'Valid Till Date' : 'Due Date';

  const headerHtml = `
    <table style="width:100%;border-collapse:collapse;margin-bottom:20px;border-bottom:1px solid #E5E7EB;padding-bottom:14px;">
      <tr>
        <td style="vertical-align:top;padding-bottom:12px;">
          <h1 style="margin:0 0 10px 0;font-size:24px;font-weight:700;color:#111827;letter-spacing:-0.01em;">
            ${docTitleLabel}
          </h1>
          ${!isQuote ? `<div style="font-size:11px;font-weight:600;color:#6B7280;margin-bottom:4px;">Invoice Details</div>` : ''}
          <table style="border-collapse:collapse;font-size:11px;">
            <tr>
              <td style="color:#6B7280;padding:2.5px 26px 2.5px 0;">${noLabel}</td>
              <td style="font-weight:700;color:#111827;">${escapeHtml(docNo)}</td>
            </tr>
            <tr>
              <td style="color:#6B7280;padding:2.5px 26px 2.5px 0;">${dateLabel}</td>
              <td style="font-weight:700;color:#111827;">${escapeHtml(docDate)}</td>
            </tr>
            ${dueDate ? `
              <tr>
                <td style="color:#6B7280;padding:2.5px 26px 2.5px 0;">${dueLabel}</td>
                <td style="font-weight:700;color:#111827;">${escapeHtml(dueDate)}</td>
              </tr>
            ` : ''}
          </table>
        </td>
        <td style="text-align:right;vertical-align:top;padding-bottom:12px;">
          <img src="${logoSrc}" alt="Murugan Enterprises" style="width:116px;height:116px;object-fit:contain;display:inline-block;" />
        </td>
      </tr>
    </table>
    <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
      <tr>
        <td style="width:50%;vertical-align:top;padding-right:20px;">
          <div style="font-size:12px;font-weight:600;color:#4B5563;margin-bottom:5px;">${isQuote ? 'Quotation From' : 'Billed By'}</div>
          ${companyBlockHtml}
        </td>
        <td style="width:50%;vertical-align:top;padding-left:20px;">
          <div style="font-size:12px;font-weight:600;color:#4B5563;margin-bottom:5px;">${isQuote ? 'Quotation For' : 'Billed To'}</div>
          ${clientBlockHtml}
        </td>
      </tr>
    </table>
    <table style="width:100%;border-collapse:collapse;font-size:11px;color:#4B5563;margin-bottom:12px;">
      <tr>
        <td style="width:50%;text-align:center;padding:5px 0;">Country of Supply: <strong style="color:#111827;">${escapeHtml(countryOfSupply)}</strong></td>
        <td style="width:50%;text-align:center;padding:5px 0;">Place of Supply: <strong style="color:#111827;">${escapeHtml(placeOfSupply)}</strong></td>
      </tr>
    </table>
  `;

  const renderRows = () => {
    if (!finalRows.length) {
      return `<tr><td colspan="11" style="padding:16px;text-align:center;color:#6B7280;border-bottom:1px solid #E5E7EB;">No items recorded</td></tr>`;
    }
    return finalRows.map((item, idx) => {
      const groupRow = (doc.use_groups && (idx === 0 || (item.group_name || '') !== (finalRows[idx - 1].group_name || '')))
        ? `<tr style="background:#F9FAFB;"><td colspan="11" style="padding:7px 8px;font-weight:700;font-size:10.5px;color:#111827;border-bottom:1px solid #E5E7EB;">${escapeHtml(item.group_name || 'GENERAL')}</td></tr>`
        : '';
      const rowBg = idx % 2 === 1 ? '#FAFAFA' : '#FFFFFF';
      return groupRow + `
        <tr style="background:${rowBg};">
          <td style="padding:8px 5px;border-bottom:1px solid #E5E7EB;text-align:center;color:#6B7280;vertical-align:top;">${idx + 1}.</td>
          <td style="padding:8px 6px;border-bottom:1px solid #E5E7EB;font-weight:600;color:#111827;text-align:left;vertical-align:top;word-break:break-word;">${escapeHtml(item.name)}</td>
          <td style="padding:8px 5px;border-bottom:1px solid #E5E7EB;text-align:center;color:#4B5563;vertical-align:top;">${escapeHtml(item.hsn || '—')}</td>
          <td style="padding:8px 5px;border-bottom:1px solid #E5E7EB;text-align:left;color:#374151;vertical-align:top;">${escapeHtml(item.size || '—')}</td>
          <td style="padding:8px 5px;border-bottom:1px solid #E5E7EB;text-align:right;color:#1F2937;vertical-align:top;">${item.gst_rate}%</td>
          <td style="padding:8px 5px;border-bottom:1px solid #E5E7EB;text-align:right;color:#1F2937;vertical-align:top;">${Number(item.quantity).toLocaleString('en-IN')}</td>
          <td style="padding:8px 5px;border-bottom:1px solid #E5E7EB;text-align:right;color:#1F2937;vertical-align:top;">${formatINRCompact(item.unit_rate)}</td>
          <td style="padding:8px 5px;border-bottom:1px solid #E5E7EB;text-align:right;color:#1F2937;vertical-align:top;">${formatINRPlain(item.amount)}</td>
          ${isInterState
            ? `<td style="padding:8px 5px;border-bottom:1px solid #E5E7EB;text-align:right;color:#1F2937;vertical-align:top;">${formatINRPlain(item.igst)}</td>`
            : `<td style="padding:8px 5px;border-bottom:1px solid #E5E7EB;text-align:right;color:#1F2937;vertical-align:top;">${formatINRPlain(item.cgst)}</td>
               <td style="padding:8px 5px;border-bottom:1px solid #E5E7EB;text-align:right;color:#1F2937;vertical-align:top;">${formatINRPlain(item.sgst)}</td>`
          }
          <td style="padding:8px 6px;border-bottom:1px solid #E5E7EB;text-align:right;font-weight:700;color:#111827;vertical-align:top;">${formatINRPlain(item.total)}</td>
        </tr>
      `;
    }).join('');
  };

  const totalsRowsHtml = `
    <table style="width:245px;border-collapse:collapse;font-size:11.5px;margin-left:auto;">
      <tr>
        <td style="color:#4B5563;padding:3.5px 0;">Amount</td>
        <td style="text-align:right;font-weight:600;color:#111827;padding:3.5px 0;">${formatINRPlain(subtotal)}</td>
      </tr>
      ${isInterState ? `
        <tr>
          <td style="color:#4B5563;padding:3.5px 0;">IGST</td>
          <td style="text-align:right;font-weight:600;color:#111827;padding:3.5px 0;">${formatINRPlain(totalIgst)}</td>
        </tr>
      ` : `
        <tr>
          <td style="color:#4B5563;padding:3.5px 0;">CGST</td>
          <td style="text-align:right;font-weight:600;color:#111827;padding:3.5px 0;">${formatINRPlain(totalCgst)}</td>
        </tr>
        <tr>
          <td style="color:#4B5563;padding:3.5px 0;">SGST</td>
          <td style="text-align:right;font-weight:600;color:#111827;padding:3.5px 0;">${formatINRPlain(totalSgst)}</td>
        </tr>
      `}
      <tr>
        <td style="color:#4B5563;padding:3.5px 0;">Discounts</td>
        <td style="text-align:right;font-weight:600;color:#111827;padding:3.5px 0;">${discount > 0 ? `(${formatINRPlain(discount)})` : formatINRPlain(0)}</td>
      </tr>
      <tr>
        <td style="color:#4B5563;padding:3.5px 0;">Round Up</td>
        <td style="text-align:right;font-weight:600;color:#111827;padding:3.5px 0;">${formatINRPlain(roundUp)}</td>
      </tr>
      <tr>
        <td style="color:#4B5563;padding:3.5px 0;">Extra Charges</td>
        <td style="text-align:right;font-weight:600;color:#111827;padding:3.5px 0;">${formatINRPlain(extraCharges)}</td>
      </tr>
      ${deliveryCharges > 0 ? `
        <tr>
          <td style="color:#4B5563;padding:3.5px 0;">Delivery Charges</td>
          <td style="text-align:right;font-weight:600;color:#111827;padding:3.5px 0;">${formatINRPlain(deliveryCharges)}</td>
        </tr>
      ` : ''}
      <tr>
        <td style="padding:9px 0;border-top:1.5px solid #111827;border-bottom:1.5px solid #111827;font-size:14px;font-weight:700;color:#111827;">Total (INR)</td>
        <td style="padding:9px 0;text-align:right;border-top:1.5px solid #111827;border-bottom:1.5px solid #111827;font-size:14px;font-weight:700;color:#111827;">${formatINRPlain(grandTotal)}</td>
      </tr>
      ${(paidAmount > 0 || (isInvoice && balanceDue > 0)) ? `
        <tr>
          <td style="color:#4B5563;padding:5px 0 2px 0;font-size:11px;">Amount Paid</td>
          <td style="text-align:right;color:#111827;padding:5px 0 2px 0;font-size:11px;">(${formatINRPlain(paidAmount)})</td>
        </tr>
        <tr>
          <td style="color:#111827;padding:2px 0;font-size:11px;font-weight:600;">Due Amount</td>
          <td style="text-align:right;color:#111827;padding:2px 0;font-size:11px;font-weight:600;">${formatINRPlain(balanceDue)}</td>
        </tr>
      ` : ''}
    </table>
  `;

  return `
    <div style="position:relative;font-family:Inter,Arial,Helvetica,sans-serif;color:#1F2937;background:#ffffff;padding:28px 30px;width:794px;min-height:1123px;max-width:100%;box-sizing:border-box;font-size:11px;line-height:1.5;overflow:hidden;">
      ${watermarkHtml}
      <div style="position:relative;z-index:1;">
        ${headerHtml}

        <table style="width:100%;border-collapse:collapse;font-size:10.5px;margin-bottom:18px;border:1px solid #E5E7EB;">
          <thead>
            <tr style="background:#1F2937;color:#ffffff;">
              <th style="padding:8px 4px;text-align:center;font-weight:600;width:22px;">#</th>
              <th style="padding:8px 6px;text-align:left;font-weight:600;">Item</th>
              <th style="padding:8px 4px;text-align:center;font-weight:600;width:52px;">HSN/SAC</th>
              <th style="padding:8px 4px;text-align:left;font-weight:600;width:64px;">Size</th>
              <th style="padding:8px 4px;text-align:right;font-weight:600;width:54px;white-space:nowrap;">GST Rate</th>
              <th style="padding:8px 4px;text-align:right;font-weight:600;width:50px;">Quantity</th>
              <th style="padding:8px 4px;text-align:right;font-weight:600;width:46px;">Rate</th>
              <th style="padding:8px 4px;text-align:right;font-weight:600;width:68px;">Amount</th>
              ${isInterState
                ? `<th style="padding:8px 4px;text-align:right;font-weight:600;width:58px;">IGST</th>`
                : `<th style="padding:8px 4px;text-align:right;font-weight:600;width:54px;">CGST</th>
                   <th style="padding:8px 4px;text-align:right;font-weight:600;width:54px;">SGST</th>`
              }
              <th style="padding:8px 5px;text-align:right;font-weight:600;width:72px;">Total</th>
            </tr>
          </thead>
          <tbody>${renderRows()}</tbody>
        </table>

        <table class="no-break" style="width:100%;border-collapse:collapse;margin-top:8px;">
          <tr>
            <td style="vertical-align:top;padding-right:24px;">
              <div style="font-size:11px;color:#1F2937;margin-bottom:6px;line-height:1.5;">
                <strong>Total (in words) :</strong> ${escapeHtml(numberToWordsIndian(grandTotal))}
              </div>
              ${bankDetailsHtml}
            </td>
            <td style="width:250px;vertical-align:top;">
              ${totalsRowsHtml}
            </td>
          </tr>
        </table>

        ${termsText ? `
          <div class="no-break" style="margin-top:24px;padding-top:14px;border-top:1px solid #E5E7EB;">
            <div style="font-size:12px;color:#1F2937;font-weight:700;margin-bottom:6px;">Terms and Conditions</div>
            <div style="font-size:10.5px;color:#4B5563;white-space:pre-line;line-height:1.6;">${escapeHtml(termsText)}</div>
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

/**
 * Builds a true vector pdfmake document definition for Quotation, Proforma Invoice,
 * and Tax Invoice mirroring buildSalesDocumentA4Html with clean minimal styling,
 * repeating table headers on page 2+, non-breaking rows, and Page X of Y footer.
 */
export function buildSalesDocumentPdfDefinition(doc, docType = 'quote', options = {}) {
  if (!doc) return null;
  const { logoDataUrl = null, signatureDataUrl = null } = options;
  const data = prepareSalesDocumentData(doc, docType);
  const {
    isQuote, isProforma, isInvoice, countryOfSupply, placeOfSupply, isInterState,
    finalRows, subtotal, discount, extraCharges, deliveryCharges,
    totalCgst, totalSgst, totalIgst, grandTotal, roundUp,
    paidAmount, balanceDue, clientAddressDisplay,
    docNo, docDate, dueDate, termsText
  } = data;

  const companyLines = [
    { text: 'MURUGAN ENTERPRISES', bold: true, fontSize: 10.5, color: '#111827', margin: [0, 0, 0, 3] },
    { text: '36/4, Ambasamudram to Tenkasi main road,\nALWARKURICHI,\nTamil Nadu, India - 627412', fontSize: 8.5, color: '#4B5563', lineHeight: 1.45 },
    { text: [{ text: 'GSTIN: ', bold: true }, '33KRQPS6169P1ZE'], fontSize: 8.5, color: '#1F2937', margin: [0, 5, 0, 0] },
    { text: [{ text: 'PAN: ', bold: true }, 'KRQPS6169P'], fontSize: 8.5, color: '#1F2937', margin: [0, 1.5, 0, 0] },
    { text: [{ text: 'Phone: ', bold: true }, '+91 90252 68869'], fontSize: 8.5, color: '#1F2937', margin: [0, 1.5, 0, 0] }
  ];

  const clientLines = [
    { text: String(doc.school_name || doc.billed_to_name || '—'), bold: true, fontSize: 10.5, color: '#111827', margin: [0, 0, 0, 3] },
    ...(clientAddressDisplay ? [{ text: clientAddressDisplay, fontSize: 8.5, color: '#4B5563', lineHeight: 1.45 }] : []),
    ...(doc.gstin ? [{ text: [{ text: 'GSTIN: ', bold: true }, String(doc.gstin)], fontSize: 8.5, color: '#1F2937', margin: [0, 4, 0, 0] }] : []),
    ...(doc.phone ? [{ text: [{ text: 'Phone: ', bold: true }, String(doc.phone)], fontSize: 8.5, color: '#1F2937', margin: [0, 3, 0, 0] }] : [])
  ];

  const docTitleLabel = isQuote ? 'QUOTATION' : isProforma ? 'Proforma Invoice' : 'Invoice';
  const noLabel = isQuote ? 'Quotation No' : 'Invoice No';
  const dateLabel = isQuote ? 'Quotation Date' : 'Invoice Date';
  const dueLabel = isQuote ? 'Valid Till Date' : 'Due Date';

  const headerContent = [
    {
      columns: [
        {
          width: '*',
          stack: [
            { text: docTitleLabel, fontSize: 21, bold: true, color: '#111827', margin: [0, 0, 0, 8] },
            ...(!isQuote ? [{ text: 'Invoice Details', fontSize: 8.5, bold: true, color: '#6B7280', margin: [0, 0, 0, 3] }] : []),
            {
              table: {
                widths: ['auto', '*'],
                body: [
                  [{ text: noLabel, color: '#6B7280', fontSize: 8.5 }, { text: String(docNo), bold: true, color: '#111827', fontSize: 8.5 }],
                  [{ text: dateLabel, color: '#6B7280', fontSize: 8.5 }, { text: String(docDate), bold: true, color: '#111827', fontSize: 8.5 }],
                  ...(dueDate ? [[{ text: dueLabel, color: '#6B7280', fontSize: 8.5 }, { text: String(dueDate), bold: true, color: '#111827', fontSize: 8.5 }]] : [])
                ]
              },
              layout: {
                hLineWidth: () => 0,
                vLineWidth: () => 0,
                paddingLeft: () => 0,
                paddingRight: () => 18,
                paddingTop: () => 1.8,
                paddingBottom: () => 1.8
              }
            }
          ]
        },
        logoDataUrl
          ? { image: logoDataUrl, fit: [104, 104], alignment: 'right' }
          : { text: '' }
      ],
      margin: [0, 0, 0, 12]
    },
    {
      canvas: [{ type: 'line', x1: 0, y1: 0, x2: 539, y2: 0, lineWidth: 0.75, lineColor: '#E5E7EB' }],
      margin: [0, 0, 0, 14]
    },
    {
      columns: [
        {
          width: '50%',
          margin: [0, 0, 14, 0],
          stack: [
            { text: isQuote ? 'Quotation From' : 'Billed By', bold: true, fontSize: 9.5, color: '#4B5563', margin: [0, 0, 0, 4] },
            ...companyLines
          ]
        },
        {
          width: '50%',
          margin: [14, 0, 0, 0],
          stack: [
            { text: isQuote ? 'Quotation For' : 'Billed To', bold: true, fontSize: 9.5, color: '#4B5563', margin: [0, 0, 0, 4] },
            ...clientLines
          ]
        }
      ],
      margin: [0, 0, 0, 14]
    },
    {
      columns: [
        {
          width: '50%',
          alignment: 'center',
          text: [
            { text: 'Country of Supply: ', color: '#4B5563', fontSize: 8.5 },
            { text: String(countryOfSupply), bold: true, color: '#111827', fontSize: 8.5 }
          ]
        },
        {
          width: '50%',
          alignment: 'center',
          text: [
            { text: 'Place of Supply: ', color: '#4B5563', fontSize: 8.5 },
            { text: String(placeOfSupply), bold: true, color: '#111827', fontSize: 8.5 }
          ]
        }
      ],
      margin: [0, 0, 0, 10]
    }
  ];

  // Clean 10/11-column structure matching: # | Item | HSN/SAC | Size | GST Rate | Quantity | Rate | Amount | CGST | SGST | Total
  const colDefs = [
    { label: '#', width: 15, align: 'center' },
    { label: 'Item', width: '*', align: 'left' },
    { label: 'HSN/SAC', width: 35, align: 'center' },
    { label: 'Size', width: 40, align: 'left' },
    { label: 'GST Rate', width: 34, align: 'right' },
    { label: 'Quantity', width: 32, align: 'right' },
    { label: 'Rate', width: 30, align: 'right' },
    { label: 'Amount', width: 52, align: 'right' },
    ...(isInterState
      ? [{ label: 'IGST', width: 44, align: 'right' }]
      : [
          { label: 'CGST', width: 39, align: 'right' },
          { label: 'SGST', width: 39, align: 'right' }
        ]),
    { label: 'Total', width: 54, align: 'right' }
  ];

  const colCount = colDefs.length;
  const tableBody = [
    colDefs.map(c => ({
      text: c.label,
      bold: true,
      fontSize: 7.5,
      color: '#ffffff',
      fillColor: '#1F2937',
      alignment: c.align
    }))
  ];

  if (!finalRows.length) {
    tableBody.push([
      {
        text: 'No items recorded',
        colSpan: colCount,
        alignment: 'center',
        color: '#6B7280',
        fontSize: 8.5,
        margin: [0, 8, 0, 8]
      },
      ...Array(colCount - 1).fill({})
    ]);
  } else {
    finalRows.forEach((item, idx) => {
      if (doc.use_groups && (idx === 0 || (item.group_name || '') !== (finalRows[idx - 1].group_name || ''))) {
        tableBody.push([
          {
            text: String(item.group_name || 'GENERAL'),
            colSpan: colCount,
            bold: true,
            fontSize: 8.5,
            color: '#111827',
            fillColor: '#F9FAFB'
          },
          ...Array(colCount - 1).fill({})
        ]);
      }

      const rowFill = idx % 2 === 1 ? '#FAFAFA' : '#FFFFFF';
      tableBody.push([
        { text: `${idx + 1}.`, alignment: 'center', color: '#6B7280', fontSize: 8, fillColor: rowFill },
        { text: String(item.name), bold: true, fontSize: 8, color: '#111827', alignment: 'left', fillColor: rowFill },
        { text: String(item.hsn || '—'), alignment: 'center', color: '#4B5563', fontSize: 7.5, fillColor: rowFill },
        { text: String(item.size || '—'), alignment: 'left', color: '#374151', fontSize: 7.5, fillColor: rowFill },
        { text: `${item.gst_rate}%`, alignment: 'right', fontSize: 8, color: '#1F2937', fillColor: rowFill },
        { text: Number(item.quantity).toLocaleString('en-IN'), alignment: 'right', fontSize: 8, color: '#1F2937', fillColor: rowFill },
        { text: formatINRCompact(item.unit_rate), alignment: 'right', fontSize: 8, color: '#1F2937', fillColor: rowFill },
        { text: formatINRPlain(item.amount), alignment: 'right', fontSize: 8, color: '#1F2937', fillColor: rowFill },
        ...(isInterState
          ? [{ text: formatINRPlain(item.igst), alignment: 'right', fontSize: 8, color: '#1F2937', fillColor: rowFill }]
          : [
              { text: formatINRPlain(item.cgst), alignment: 'right', fontSize: 8, color: '#1F2937', fillColor: rowFill },
              { text: formatINRPlain(item.sgst), alignment: 'right', fontSize: 8, color: '#1F2937', fillColor: rowFill }
            ]),
        { text: formatINRPlain(item.total), alignment: 'right', bold: true, color: '#111827', fontSize: 8, fillColor: rowFill }
      ]);
    });
  }

  const bankDetailsBlock = !doc.hide_bank_details
    ? {
        margin: [0, 8, 0, 0],
        stack: [
          { text: 'Bank Details', bold: true, fontSize: 9.5, color: '#1F2937', margin: [0, 0, 0, 5] },
          {
            table: {
              widths: [88, '*'],
              body: [
                [{ text: 'Account Name', color: '#6B7280', fontSize: 8.5 }, { text: 'MURUGAN ENTERPRISES', bold: true, color: '#111827', fontSize: 8.5 }],
                [{ text: 'Account Number', color: '#6B7280', fontSize: 8.5 }, { text: '44909857955', bold: true, color: '#111827', fontSize: 8.5 }],
                [{ text: 'IFSC', color: '#6B7280', fontSize: 8.5 }, { text: 'SBIN0002189', bold: true, color: '#111827', fontSize: 8.5 }],
                [{ text: 'Account Type', color: '#6B7280', fontSize: 8.5 }, { text: 'Current', bold: true, color: '#111827', fontSize: 8.5 }],
                [{ text: 'Bank', color: '#6B7280', fontSize: 8.5 }, { text: 'state bank of india', bold: true, color: '#111827', fontSize: 8.5 }]
              ]
            },
            layout: {
              hLineWidth: () => 0,
              vLineWidth: () => 0,
              paddingLeft: () => 0,
              paddingRight: () => 12,
              paddingTop: () => 2,
              paddingBottom: () => 2
            }
          }
        ]
      }
    : null;

  const totalsBody = [
    [{ text: 'Amount', color: '#4B5563', fontSize: 9 }, { text: formatINRPlain(subtotal), alignment: 'right', bold: true, color: '#111827', fontSize: 9 }],
    ...(isInterState
      ? [[{ text: 'IGST', color: '#4B5563', fontSize: 9 }, { text: formatINRPlain(totalIgst), alignment: 'right', bold: true, color: '#111827', fontSize: 9 }]]
      : [
          [{ text: 'CGST', color: '#4B5563', fontSize: 9 }, { text: formatINRPlain(totalCgst), alignment: 'right', bold: true, color: '#111827', fontSize: 9 }],
          [{ text: 'SGST', color: '#4B5563', fontSize: 9 }, { text: formatINRPlain(totalSgst), alignment: 'right', bold: true, color: '#111827', fontSize: 9 }]
        ]),
    [{ text: 'Discounts', color: '#4B5563', fontSize: 9 }, { text: discount > 0 ? `(${formatINRPlain(discount)})` : formatINRPlain(0), alignment: 'right', bold: true, color: '#111827', fontSize: 9 }],
    [{ text: 'Round Up', color: '#4B5563', fontSize: 9 }, { text: formatINRPlain(roundUp), alignment: 'right', bold: true, color: '#111827', fontSize: 9 }],
    [{ text: 'Extra Charges', color: '#4B5563', fontSize: 9 }, { text: formatINRPlain(extraCharges), alignment: 'right', bold: true, color: '#111827', fontSize: 9 }],
    ...(deliveryCharges > 0
      ? [[{ text: 'Delivery Charges', color: '#4B5563', fontSize: 9 }, { text: formatINRPlain(deliveryCharges), alignment: 'right', bold: true, color: '#111827', fontSize: 9 }]]
      : [])
  ];

  const grandTotalBlock = {
    margin: [0, 4, 0, 0],
    table: {
      widths: ['*', 'auto'],
      body: [[
        { text: 'Total (INR)', bold: true, fontSize: 11, color: '#111827' },
        { text: formatINRPlain(grandTotal), bold: true, fontSize: 11, color: '#111827', alignment: 'right' }
      ]]
    },
    layout: {
      hLineWidth: (i, node) => (i === 0 || i === node.table.body.length ? 1.4 : 0),
      vLineWidth: () => 0,
      hLineColor: () => '#111827',
      paddingLeft: () => 0,
      paddingRight: () => 0,
      paddingTop: () => 6,
      paddingBottom: () => 6
    }
  };

  const paymentSummaryBlock = (paidAmount > 0 || (isInvoice && balanceDue > 0))
    ? {
        margin: [0, 4, 0, 0],
        table: {
          widths: ['*', 'auto'],
          body: [
            [{ text: 'Amount Paid', color: '#4B5563', fontSize: 8.5 }, { text: `(${formatINRPlain(paidAmount)})`, alignment: 'right', color: '#111827', fontSize: 8.5 }],
            [{ text: 'Due Amount', color: '#111827', bold: true, fontSize: 8.5 }, { text: formatINRPlain(balanceDue), alignment: 'right', bold: true, color: '#111827', fontSize: 8.5 }]
          ]
        },
        layout: {
          hLineWidth: () => 0,
          vLineWidth: () => 0,
          paddingLeft: () => 0,
          paddingRight: () => 0,
          paddingTop: () => 2,
          paddingBottom: () => 2
        }
      }
    : null;

  const summarySection = {
    unbreakable: true,
    margin: [0, 6, 0, 0],
    columns: [
      {
        width: '*',
        margin: [0, 0, 18, 0],
        stack: [
          { text: [{ text: 'Total (in words) : ', bold: true }, numberToWordsIndian(grandTotal)], fontSize: 8.5, color: '#1F2937', margin: [0, 0, 0, 6], lineHeight: 1.4 },
          ...(bankDetailsBlock ? [bankDetailsBlock] : [])
        ]
      },
      {
        width: 215,
        stack: [
          {
            table: { widths: ['*', 'auto'], body: totalsBody },
            layout: {
              hLineWidth: () => 0,
              vLineWidth: () => 0,
              paddingLeft: () => 0,
              paddingRight: () => 0,
              paddingTop: () => 2.8,
              paddingBottom: () => 2.8
            }
          },
          grandTotalBlock,
          ...(paymentSummaryBlock ? [paymentSummaryBlock] : [])
        ]
      }
    ]
  };

  const termsAndSignatureStack = [];
  if (termsText) {
    termsAndSignatureStack.push({
      margin: [0, 16, 0, 0],
      stack: [
        { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 539, y2: 0, lineWidth: 0.6, lineColor: '#E5E7EB' }], margin: [0, 0, 0, 10] },
        { text: 'Terms and Conditions', bold: true, fontSize: 9.5, color: '#1F2937', margin: [0, 0, 0, 4] },
        { text: String(termsText), fontSize: 8.5, color: '#4B5563', lineHeight: 1.45 }
      ]
    });
  }

  if (signatureDataUrl) {
    termsAndSignatureStack.push({
      margin: [0, 18, 0, 0],
      columns: [
        { width: '*', text: '' },
        {
          width: 'auto',
          alignment: 'right',
          stack: [
            { text: 'For MURUGAN ENTERPRISES', bold: true, fontSize: 9, color: '#111827' },
            { image: signatureDataUrl, width: 80, alignment: 'right', margin: [0, 6, 0, 6] },
            { text: 'Authorised Signatory', fontSize: 8.5, color: '#4B5563' }
          ]
        }
      ]
    });
  }

  return {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: [24, 24, 24, 30],
    defaultStyle: {
      font: 'Roboto',
      fontSize: 9,
      color: '#1F2937',
      lineHeight: 1.4
    },
    background: logoDataUrl
      ? (currentPage, pageSize) => [
          {
            image: logoDataUrl,
            width: 310,
            opacity: 0.07,
            absolutePosition: {
              x: (pageSize.width - 310) / 2,
              y: (pageSize.height - 310) / 2
            }
          }
        ]
      : undefined,
    footer: (currentPage, pageCount) => ({
      text: `Page ${currentPage} of ${pageCount}`,
      alignment: 'right',
      fontSize: 8,
      color: '#6B7280',
      margin: [24, 8, 24, 0]
    }),
    content: [
      ...headerContent,
      {
        margin: [0, 0, 0, 14],
        table: {
          headerRows: 1,
          dontBreakRows: true,
          widths: colDefs.map(c => c.width),
          body: tableBody
        },
        layout: {
          hLineWidth: (i, node) => (i === 0 || i === 1 || i === node.table.body.length ? 0.75 : 0.6),
          vLineWidth: (i, node) => (i === 0 || i === node.table.widths.length ? 0.6 : 0),
          hLineColor: (i) => (i <= 1 ? '#1F2937' : '#E5E7EB'),
          vLineColor: () => '#E5E7EB',
          paddingLeft: () => 2.5,
          paddingRight: () => 2.5,
          paddingTop: () => 5.5,
          paddingBottom: () => 5.5
        }
      },
      summarySection,
      ...(termsAndSignatureStack.length > 0
        ? [{ unbreakable: true, stack: termsAndSignatureStack }]
        : [])
    ]
  };
}

/**
 * Normalizes Purchase Bill fields and calculations for both HTML print and vector PDF.
 */
function preparePurchaseBillData(bill, vendorsList = []) {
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
  const computedFinalGrand = round2(Math.max(0, finalSubtotal - discount) + finalTax + extraCharges);
  const finalGrand = bill.amount != null ? round2(bill.amount) : computedFinalGrand;
  const roundUp = round2(finalGrand - computedFinalGrand);
  const amountPaid = round2(bill.amountPaid ?? bill.amount_paid ?? 0);
  const dueAmount = bill.dueAmount != null
    ? round2(bill.dueAmount)
    : (bill.due_amount != null ? round2(bill.due_amount) : round2(Math.max(0, finalGrand - amountPaid)));

  return {
    vendor, isIgst, countryOfSupply, placeOfSupply, invoiceNo, purchaseNo,
    purchaseDate, dueDate, vendorName, groups, hasRealGroups, allItems,
    discount, extraCharges, finalSubtotal, finalTax, finalGrand, roundUp, amountPaid, dueAmount
  };
}

/**
 * Generates clean, minimal A4 HTML for Purchase Bill matching the unified reference design.
 */
export function buildPurchaseBillA4Html(bill, vendorsList = []) {
  if (!bill) return '';
  const {
    vendor, isIgst, countryOfSupply, placeOfSupply, invoiceNo, purchaseNo,
    purchaseDate, dueDate, vendorName, groups, hasRealGroups, allItems,
    discount, extraCharges, finalSubtotal, finalTax, finalGrand, roundUp, amountPaid, dueAmount
  } = preparePurchaseBillData(bill, vendorsList);

  const logoSrc = '/assets/logo_printing_crop.png';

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
      const hsnVal = escapeHtml(item.hsn || '—');
      const descHtml = item.item_description ? `<div style="font-size:9.5px;color:#4B5563;margin-top:2px;">${escapeHtml(item.item_description)}</div>` : '';

      return `
        <tr style="background:${idx % 2 === 1 ? '#FAFAFA' : '#FFFFFF'};">
          <td style="padding:8px 4px;border-bottom:1px solid #E5E7EB;text-align:center;color:#6B7280;vertical-align:top;">${idx + 1}.</td>
          <td style="padding:8px 6px;border-bottom:1px solid #E5E7EB;font-weight:600;color:#111827;vertical-align:top;word-break:break-word;">
            ${itemName}${descHtml}
          </td>
          <td style="padding:8px 4px;border-bottom:1px solid #E5E7EB;text-align:center;color:#4B5563;vertical-align:top;">${hsnVal}</td>
          <td style="padding:8px 4px;border-bottom:1px solid #E5E7EB;text-align:left;color:#374151;vertical-align:top;">${escapeHtml(item.size || '—')}</td>
          <td style="padding:8px 4px;border-bottom:1px solid #E5E7EB;text-align:right;color:#1F2937;vertical-align:top;">${gst}%</td>
          <td style="padding:8px 4px;border-bottom:1px solid #E5E7EB;text-align:right;color:#1F2937;vertical-align:top;">${qty}</td>
          <td style="padding:8px 4px;border-bottom:1px solid #E5E7EB;text-align:right;color:#1F2937;vertical-align:top;">${formatINRCompact(rate)}</td>
          <td style="padding:8px 4px;border-bottom:1px solid #E5E7EB;text-align:right;color:#1F2937;vertical-align:top;">${formatINRPlain(amt)}</td>
          <td style="padding:8px 4px;border-bottom:1px solid #E5E7EB;text-align:right;color:#1F2937;vertical-align:top;">${formatINRPlain(tax)}</td>
          <td style="padding:8px 6px;border-bottom:1px solid #E5E7EB;text-align:right;font-weight:700;color:#111827;vertical-align:top;">${formatINRPlain(tot)}</td>
        </tr>
      `;
    }).join('');

    const groupHeader = hasRealGroups
      ? `<tr style="background:#F9FAFB;"><td colspan="10" style="padding:7px 8px;font-weight:700;font-size:10.5px;color:#111827;border-bottom:1px solid #E5E7EB;text-transform:uppercase;">${escapeHtml(group.name || 'ITEMS')}</td></tr>`
      : '';

    const groupSubtotal = hasRealGroups ? `
      <tr style="background:#F9FAFB;font-weight:700;">
        <td style="padding:7px 4px;border-bottom:1px solid #E5E7EB;"></td>
        <td style="padding:7px 6px;border-bottom:1px solid #E5E7EB;color:#111827;">Sub total</td>
        <td style="padding:7px 4px;border-bottom:1px solid #E5E7EB;"></td>
        <td style="padding:7px 4px;border-bottom:1px solid #E5E7EB;"></td>
        <td style="padding:7px 4px;border-bottom:1px solid #E5E7EB;"></td>
        <td style="padding:7px 4px;border-bottom:1px solid #E5E7EB;text-align:right;color:#111827;">${gQty}</td>
        <td style="padding:7px 4px;border-bottom:1px solid #E5E7EB;"></td>
        <td style="padding:7px 4px;border-bottom:1px solid #E5E7EB;text-align:right;color:#111827;">${formatINRPlain(gAmount)}</td>
        <td style="padding:7px 4px;border-bottom:1px solid #E5E7EB;"></td>
        <td style="padding:7px 6px;border-bottom:1px solid #E5E7EB;text-align:right;color:#111827;">${formatINRPlain(gTotal)}</td>
      </tr>
    ` : '';

    return groupHeader + itemRows + groupSubtotal;
  };

  const rowsHtml = groups.length > 0 && allItems.length > 0
    ? groups.map(renderGroupSection).join('')
    : `<tr><td colspan="10" style="padding:16px;text-align:center;color:#6B7280;">No itemized breakdown recorded</td></tr>`;

  const vendorAddressLines = [
    vendor.address || '',
    [vendor.city, vendor.state, vendor.country || 'India'].filter(Boolean).join(', ')
  ].filter(Boolean).map(escapeHtml).join('<br/>');

  return `
    <div style="position:relative;font-family:Inter,Arial,Helvetica,sans-serif;color:#1F2937;background:#ffffff;padding:28px 30px;width:794px;min-height:1123px;max-width:100%;box-sizing:border-box;font-size:11px;line-height:1.5;overflow:hidden;">
      <div style="position:absolute;top:290px;left:50%;margin-left:-170px;width:340px;height:340px;pointer-events:none;z-index:0;opacity:0.07;text-align:center;">
        <img src="${logoSrc}" alt="Watermark" style="width:340px;height:340px;object-fit:contain;display:block;margin:0 auto;" />
      </div>
      <div style="position:relative;z-index:1;">
        <table style="width:100%;border-collapse:collapse;margin-bottom:20px;border-bottom:1px solid #E5E7EB;">
          <tr>
            <td style="vertical-align:top;padding-bottom:12px;">
              <h1 style="margin:0 0 10px 0;font-size:24px;font-weight:700;color:#111827;letter-spacing:-0.01em;">Purchase</h1>
              <table style="border-collapse:collapse;font-size:11px;">
                ${invoiceNo ? `<tr><td style="color:#6B7280;padding:2.5px 26px 2.5px 0;">Invoice No</td><td style="font-weight:700;color:#111827;">${escapeHtml(invoiceNo)}</td></tr>` : ''}
                <tr><td style="color:#6B7280;padding:2.5px 26px 2.5px 0;">Purchase No</td><td style="font-weight:700;color:#111827;">${escapeHtml(purchaseNo)}</td></tr>
                <tr><td style="color:#6B7280;padding:2.5px 26px 2.5px 0;">Purchase Date</td><td style="font-weight:700;color:#111827;">${escapeHtml(purchaseDate)}</td></tr>
                ${dueDate ? `<tr><td style="color:#6B7280;padding:2.5px 26px 2.5px 0;">Due Date</td><td style="font-weight:700;color:#111827;">${escapeHtml(dueDate)}</td></tr>` : ''}
              </table>
            </td>
            <td style="text-align:right;vertical-align:top;padding-bottom:12px;">
              <img src="${logoSrc}" alt="Murugan Enterprises" style="width:116px;height:116px;object-fit:contain;display:inline-block;" />
            </td>
          </tr>
        </table>

        <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
          <tr>
            <td style="width:50%;vertical-align:top;padding-right:20px;">
              <div style="font-size:12px;font-weight:600;color:#4B5563;margin-bottom:5px;">Billed By</div>
              <div style="font-weight:700;color:#111827;font-size:12.5px;margin-bottom:4px;">${escapeHtml(vendorName)}</div>
              ${vendorAddressLines ? `<div style="color:#4B5563;font-size:11px;line-height:1.55;">${vendorAddressLines}</div>` : ''}
              ${vendor.gstin ? `<div style="font-size:11px;margin-top:5px;"><strong>GSTIN:</strong> ${escapeHtml(vendor.gstin)}</div>` : ''}
              ${vendor.pan ? `<div style="font-size:11px;margin-top:2px;"><strong>PAN:</strong> ${escapeHtml(vendor.pan)}</div>` : ''}
            </td>
            <td style="width:50%;vertical-align:top;padding-left:20px;">
              <div style="font-size:12px;font-weight:600;color:#4B5563;margin-bottom:5px;">Billed To</div>
              <div style="font-weight:700;color:#111827;font-size:12.5px;margin-bottom:4px;">MURUGAN ENTERPRISES</div>
              <div style="color:#4B5563;font-size:11px;line-height:1.55;">
                36/4, Ambasamudram to Tenkasi main road,<br/>
                ALWARKURICHI,<br/>
                Tamil Nadu, India - 627412
              </div>
              <div style="font-size:11px;margin-top:5px;"><strong>GSTIN:</strong> 33KRQPS6169P1ZE</div>
              <div style="font-size:11px;margin-top:2px;"><strong>PAN:</strong> KRQPS6169P</div>
              <div style="font-size:11px;margin-top:2px;"><strong>Phone:</strong> +91 90252 68869</div>
            </td>
          </tr>
        </table>

        <table style="width:100%;border-collapse:collapse;font-size:11px;color:#4B5563;margin-bottom:12px;">
          <tr>
            <td style="width:50%;text-align:center;padding:5px 0;">Country of Supply: <strong style="color:#111827;">${escapeHtml(countryOfSupply)}</strong></td>
            <td style="width:50%;text-align:center;padding:5px 0;">Place of Supply: <strong style="color:#111827;">${escapeHtml(placeOfSupply)}</strong></td>
          </tr>
        </table>

        <table style="width:100%;border-collapse:collapse;font-size:10.5px;margin-bottom:18px;border:1px solid #E5E7EB;">
          <thead>
            <tr style="background:#1F2937;color:#ffffff;">
              <th style="padding:8px 4px;text-align:center;font-weight:600;width:22px;">#</th>
              <th style="padding:8px 6px;text-align:left;font-weight:600;">Item</th>
              <th style="padding:8px 4px;text-align:center;font-weight:600;width:52px;">HSN/SAC</th>
              <th style="padding:8px 4px;text-align:left;font-weight:600;width:64px;">Size</th>
              <th style="padding:8px 4px;text-align:right;font-weight:600;width:54px;white-space:nowrap;">GST Rate</th>
              <th style="padding:8px 4px;text-align:right;font-weight:600;width:50px;">Quantity</th>
              <th style="padding:8px 4px;text-align:right;font-weight:600;width:46px;">Rate</th>
              <th style="padding:8px 4px;text-align:right;font-weight:600;width:68px;">Amount</th>
              <th style="padding:8px 4px;text-align:right;font-weight:600;width:58px;">${isIgst ? 'IGST' : 'GST'}</th>
              <th style="padding:8px 5px;text-align:right;font-weight:600;width:72px;">Total</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>

        <table class="no-break" style="width:100%;border-collapse:collapse;margin-top:8px;">
          <tr>
            <td style="vertical-align:top;padding-right:24px;">
              <div style="font-size:11px;color:#1F2937;line-height:1.5;">
                <strong>Total (in words) :</strong> ${escapeHtml(numberToWordsIndian(finalGrand))}
              </div>
            </td>
            <td style="width:250px;vertical-align:top;">
              <table style="width:100%;border-collapse:collapse;font-size:11.5px;">
                <tr>
                  <td style="color:#4B5563;padding:3.5px 0;">Amount</td>
                  <td style="text-align:right;font-weight:600;color:#111827;padding:3.5px 0;">${formatINRPlain(finalSubtotal)}</td>
                </tr>
                ${isIgst ? `
                  <tr>
                    <td style="color:#4B5563;padding:3.5px 0;">IGST</td>
                    <td style="text-align:right;font-weight:600;color:#111827;padding:3.5px 0;">${formatINRPlain(finalTax)}</td>
                  </tr>
                ` : `
                  <tr>
                    <td style="color:#4B5563;padding:3.5px 0;">CGST</td>
                    <td style="text-align:right;font-weight:600;color:#111827;padding:3.5px 0;">${formatINRPlain(finalTax / 2)}</td>
                  </tr>
                  <tr>
                    <td style="color:#4B5563;padding:3.5px 0;">SGST</td>
                    <td style="text-align:right;font-weight:600;color:#111827;padding:3.5px 0;">${formatINRPlain(finalTax / 2)}</td>
                  </tr>
                `}
                <tr>
                  <td style="color:#4B5563;padding:3.5px 0;">Discounts</td>
                  <td style="text-align:right;font-weight:600;color:#111827;padding:3.5px 0;">${discount > 0 ? `(${formatINRPlain(discount)})` : formatINRPlain(0)}</td>
                </tr>
                <tr>
                  <td style="color:#4B5563;padding:3.5px 0;">Round Up</td>
                  <td style="text-align:right;font-weight:600;color:#111827;padding:3.5px 0;">${formatINRPlain(roundUp)}</td>
                </tr>
                <tr>
                  <td style="color:#4B5563;padding:3.5px 0;">Extra Charges</td>
                  <td style="text-align:right;font-weight:600;color:#111827;padding:3.5px 0;">${formatINRPlain(extraCharges)}</td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-top:1.5px solid #111827;border-bottom:1.5px solid #111827;font-size:14px;font-weight:700;color:#111827;">Total (INR)</td>
                  <td style="padding:9px 0;text-align:right;border-top:1.5px solid #111827;border-bottom:1.5px solid #111827;font-size:14px;font-weight:700;color:#111827;">${formatINRPlain(finalGrand)}</td>
                </tr>
                ${(amountPaid > 0 || dueAmount > 0) ? `
                  <tr>
                    <td style="padding:5px 0 2px 0;font-size:11px;color:#4B5563;">Amount Paid</td>
                    <td style="padding:5px 0 2px 0;text-align:right;font-size:11px;color:#111827;">(${formatINRPlain(amountPaid)})</td>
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
    </div>
  `;
}

/**
 * Builds a true vector pdfmake document definition for Purchase Bills
 * matching the unified minimal structure and multi-page pagination.
 */
export function buildPurchaseBillPdfDefinition(bill, vendorsList = [], options = {}) {
  if (!bill) return null;
  const { logoDataUrl = null } = options;
  const {
    vendor, isIgst, countryOfSupply, placeOfSupply, invoiceNo, purchaseNo,
    purchaseDate, dueDate, vendorName, groups, hasRealGroups, allItems,
    discount, extraCharges, finalSubtotal, finalTax, finalGrand, roundUp, amountPaid, dueAmount
  } = preparePurchaseBillData(bill, vendorsList);

  const vendorAddress = [
    vendor.address || '',
    [vendor.city, vendor.state, vendor.country || 'India'].filter(Boolean).join(', ')
  ].filter(Boolean).join('\n');

  const metaRows = [
    ...(invoiceNo ? [[{ text: 'Invoice No', color: '#6B7280', fontSize: 8.5 }, { text: String(invoiceNo), bold: true, color: '#111827', fontSize: 8.5 }]] : []),
    [{ text: 'Purchase No', color: '#6B7280', fontSize: 8.5 }, { text: String(purchaseNo), bold: true, color: '#111827', fontSize: 8.5 }],
    [{ text: 'Purchase Date', color: '#6B7280', fontSize: 8.5 }, { text: String(purchaseDate), bold: true, color: '#111827', fontSize: 8.5 }],
    ...(dueDate ? [[{ text: 'Due Date', color: '#6B7280', fontSize: 8.5 }, { text: String(dueDate), bold: true, color: '#111827', fontSize: 8.5 }]] : [])
  ];

  const colDefs = [
    { label: '#', width: 15, align: 'center' },
    { label: 'Item', width: '*', align: 'left' },
    { label: 'HSN/SAC', width: 35, align: 'center' },
    { label: 'Size', width: 40, align: 'left' },
    { label: 'GST Rate', width: 34, align: 'right' },
    { label: 'Quantity', width: 34, align: 'right' },
    { label: 'Rate', width: 32, align: 'right' },
    { label: 'Amount', width: 56, align: 'right' },
    { label: isIgst ? 'IGST' : 'GST Tax', width: 46, align: 'right' },
    { label: 'Total', width: 58, align: 'right' }
  ];

  const tableBody = [
    colDefs.map(c => ({
      text: c.label,
      bold: true,
      fontSize: 7.5,
      color: '#ffffff',
      fillColor: '#1F2937',
      alignment: c.align
    }))
  ];

  if (!groups.length || !allItems.length) {
    tableBody.push([
      {
        text: 'No itemized breakdown recorded',
        colSpan: colDefs.length,
        alignment: 'center',
        color: '#6B7280',
        fontSize: 8.5,
        margin: [0, 8, 0, 8]
      },
      ...Array(colDefs.length - 1).fill({})
    ]);
  } else {
    groups.forEach((group) => {
      const gItems = Array.isArray(group.items) ? group.items : [];
      let gQty = 0;
      let gAmount = 0;
      let gTotal = 0;

      if (hasRealGroups) {
        tableBody.push([
          {
            text: String(group.name || 'ITEMS').toUpperCase(),
            colSpan: colDefs.length,
            bold: true,
            fontSize: 8.5,
            color: '#111827',
            fillColor: '#F9FAFB'
          },
          ...Array(colDefs.length - 1).fill({})
        ]);
      }

      gItems.forEach((item, idx) => {
        const qty = Number(item.qty ?? item.quantity) || 0;
        const rate = Number(item.rate ?? item.unit_rate) || 0;
        const gst = Number(item.gstRate ?? item.gst_rate ?? 5);
        const amt = item.amount != null ? round2(item.amount) : round2(qty * rate);
        const tax = item.tax != null ? round2(item.tax) : round2(amt * (gst / 100));
        const tot = item.total != null ? round2(item.total) : round2(amt + tax);

        gQty += qty;
        gAmount = round2(gAmount + amt);
        gTotal = round2(gTotal + tot);

        const rowFill = idx % 2 === 1 ? '#FAFAFA' : '#FFFFFF';
        const descStack = [
          { text: String(item.name || item.description || 'Item'), bold: true, fontSize: 8, color: '#111827' }
        ];
        if (item.item_description) {
          descStack.push({ text: String(item.item_description), fontSize: 7.5, color: '#4B5563', margin: [0, 1, 0, 0] });
        }

        tableBody.push([
          { text: `${idx + 1}.`, alignment: 'center', color: '#6B7280', fontSize: 8, fillColor: rowFill },
          { stack: descStack, fillColor: rowFill },
          { text: String(item.hsn || '—'), alignment: 'center', color: '#4B5563', fontSize: 7.5, fillColor: rowFill },
          { text: String(item.size || '—'), alignment: 'left', color: '#374151', fontSize: 7.5, fillColor: rowFill },
          { text: `${gst}%`, alignment: 'right', fontSize: 8, color: '#1F2937', fillColor: rowFill },
          { text: Number(qty).toLocaleString('en-IN'), alignment: 'right', fontSize: 8, color: '#1F2937', fillColor: rowFill },
          { text: formatINRCompact(rate), alignment: 'right', fontSize: 8, color: '#1F2937', fillColor: rowFill },
          { text: formatINRPlain(amt), alignment: 'right', fontSize: 8, color: '#1F2937', fillColor: rowFill },
          { text: formatINRPlain(tax), alignment: 'right', fontSize: 8, color: '#1F2937', fillColor: rowFill },
          { text: formatINRPlain(tot), alignment: 'right', bold: true, color: '#111827', fontSize: 8, fillColor: rowFill }
        ]);
      });

      if (hasRealGroups) {
        tableBody.push([
          { text: '', fillColor: '#F9FAFB' },
          { text: 'Sub total', bold: true, fontSize: 8, fillColor: '#F9FAFB' },
          { text: '', fillColor: '#F9FAFB' },
          { text: '', fillColor: '#F9FAFB' },
          { text: '', fillColor: '#F9FAFB' },
          { text: Number(gQty).toLocaleString('en-IN'), alignment: 'right', bold: true, fontSize: 8, fillColor: '#F9FAFB' },
          { text: '', fillColor: '#F9FAFB' },
          { text: formatINRPlain(gAmount), alignment: 'right', bold: true, fontSize: 8, fillColor: '#F9FAFB' },
          { text: '', fillColor: '#F9FAFB' },
          { text: formatINRPlain(gTotal), alignment: 'right', bold: true, fontSize: 8, fillColor: '#F9FAFB' }
        ]);
      }
    });
  }

  const summaryRows = [
    [{ text: 'Amount', color: '#4B5563', fontSize: 9 }, { text: formatINRPlain(finalSubtotal), alignment: 'right', bold: true, color: '#111827', fontSize: 9 }],
    ...(isIgst
      ? [[{ text: 'IGST', color: '#4B5563', fontSize: 9 }, { text: formatINRPlain(finalTax), alignment: 'right', bold: true, color: '#111827', fontSize: 9 }]]
      : [
          [{ text: 'CGST', color: '#4B5563', fontSize: 9 }, { text: formatINRPlain(finalTax / 2), alignment: 'right', bold: true, color: '#111827', fontSize: 9 }],
          [{ text: 'SGST', color: '#4B5563', fontSize: 9 }, { text: formatINRPlain(finalTax / 2), alignment: 'right', bold: true, color: '#111827', fontSize: 9 }]
        ]),
    [{ text: 'Discounts', color: '#4B5563', fontSize: 9 }, { text: discount > 0 ? `(${formatINRPlain(discount)})` : formatINRPlain(0), alignment: 'right', bold: true, color: '#111827', fontSize: 9 }],
    [{ text: 'Round Up', color: '#4B5563', fontSize: 9 }, { text: formatINRPlain(roundUp), alignment: 'right', bold: true, color: '#111827', fontSize: 9 }],
    [{ text: 'Extra Charges', color: '#4B5563', fontSize: 9 }, { text: formatINRPlain(extraCharges), alignment: 'right', bold: true, color: '#111827', fontSize: 9 }]
  ];

  return {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: [24, 24, 24, 30],
    defaultStyle: {
      font: 'Roboto',
      fontSize: 9,
      color: '#1F2937',
      lineHeight: 1.4
    },
    background: logoDataUrl
      ? (currentPage, pageSize) => [
          {
            image: logoDataUrl,
            width: 310,
            opacity: 0.07,
            absolutePosition: {
              x: (pageSize.width - 310) / 2,
              y: (pageSize.height - 310) / 2
            }
          }
        ]
      : undefined,
    footer: (currentPage, pageCount) => ({
      text: `Page ${currentPage} of ${pageCount}`,
      alignment: 'right',
      fontSize: 8,
      color: '#6B7280',
      margin: [24, 8, 24, 0]
    }),
    content: [
      {
        columns: [
          {
            width: '*',
            stack: [
              { text: 'Purchase', fontSize: 21, bold: true, color: '#111827', margin: [0, 0, 0, 8] },
              {
                table: { widths: ['auto', '*'], body: metaRows },
                layout: {
                  hLineWidth: () => 0,
                  vLineWidth: () => 0,
                  paddingLeft: () => 0,
                  paddingRight: () => 18,
                  paddingTop: () => 1.8,
                  paddingBottom: () => 1.8
                }
              }
            ]
          },
          logoDataUrl
            ? { image: logoDataUrl, fit: [104, 104], alignment: 'right' }
            : { text: '' }
        ],
        margin: [0, 0, 0, 12]
      },
      {
        canvas: [{ type: 'line', x1: 0, y1: 0, x2: 539, y2: 0, lineWidth: 0.75, lineColor: '#E5E7EB' }],
        margin: [0, 0, 0, 14]
      },
      {
        margin: [0, 0, 0, 14],
        columns: [
          {
            width: '50%',
            margin: [0, 0, 14, 0],
            stack: [
              { text: 'Billed By', bold: true, fontSize: 9.5, color: '#4B5563', margin: [0, 0, 0, 4] },
              { text: String(vendorName), bold: true, fontSize: 10.5, color: '#111827', margin: [0, 0, 0, 3] },
              ...(vendorAddress ? [{ text: vendorAddress, fontSize: 8.5, color: '#4B5563', lineHeight: 1.45 }] : []),
              ...(vendor.gstin ? [{ text: [{ text: 'GSTIN: ', bold: true }, String(vendor.gstin)], fontSize: 8.5, margin: [0, 4, 0, 0] }] : []),
              ...(vendor.pan ? [{ text: [{ text: 'PAN: ', bold: true }, String(vendor.pan)], fontSize: 8.5, margin: [0, 1.5, 0, 0] }] : [])
            ]
          },
          {
            width: '50%',
            margin: [14, 0, 0, 0],
            stack: [
              { text: 'Billed To', bold: true, fontSize: 9.5, color: '#4B5563', margin: [0, 0, 0, 4] },
              { text: 'MURUGAN ENTERPRISES', bold: true, fontSize: 10.5, color: '#111827', margin: [0, 0, 0, 3] },
              { text: '36/4, Ambasamudram to Tenkasi main road,\nALWARKURICHI,\nTamil Nadu, India - 627412', fontSize: 8.5, color: '#4B5563', lineHeight: 1.45 },
              { text: [{ text: 'GSTIN: ', bold: true }, '33KRQPS6169P1ZE'], fontSize: 8.5, margin: [0, 5, 0, 0] },
              { text: [{ text: 'PAN: ', bold: true }, 'KRQPS6169P'], fontSize: 8.5, margin: [0, 1.5, 0, 0] },
              { text: [{ text: 'Phone: ', bold: true }, '+91 90252 68869'], fontSize: 8.5, margin: [0, 1.5, 0, 0] }
            ]
          }
        ]
      },
      {
        margin: [0, 0, 0, 10],
        columns: [
          {
            width: '50%',
            alignment: 'center',
            text: [{ text: 'Country of Supply: ', color: '#4B5563', fontSize: 8.5 }, { text: String(countryOfSupply), bold: true, color: '#111827', fontSize: 8.5 }]
          },
          {
            width: '50%',
            alignment: 'center',
            text: [{ text: 'Place of Supply: ', color: '#4B5563', fontSize: 8.5 }, { text: String(placeOfSupply), bold: true, color: '#111827', fontSize: 8.5 }]
          }
        ]
      },
      {
        margin: [0, 0, 0, 14],
        table: {
          headerRows: 1,
          dontBreakRows: true,
          widths: colDefs.map(c => c.width),
          body: tableBody
        },
        layout: {
          hLineWidth: (i, node) => (i === 0 || i === 1 || i === node.table.body.length ? 0.75 : 0.6),
          vLineWidth: (i, node) => (i === 0 || i === node.table.widths.length ? 0.6 : 0),
          hLineColor: (i) => (i <= 1 ? '#1F2937' : '#E5E7EB'),
          vLineColor: () => '#E5E7EB',
          paddingLeft: () => 2.5,
          paddingRight: () => 2.5,
          paddingTop: () => 5.5,
          paddingBottom: () => 5.5
        }
      },
      {
        unbreakable: true,
        margin: [0, 6, 0, 0],
        columns: [
          {
            width: '*',
            margin: [0, 0, 18, 0],
            stack: [
              { text: [{ text: 'Total (in words) : ', bold: true }, numberToWordsIndian(finalGrand)], fontSize: 8.5, color: '#1F2937', lineHeight: 1.4 }
            ]
          },
          {
            width: 215,
            stack: [
              {
                table: { widths: ['*', 'auto'], body: summaryRows },
                layout: {
                  hLineWidth: () => 0,
                  vLineWidth: () => 0,
                  paddingLeft: () => 0,
                  paddingRight: () => 0,
                  paddingTop: () => 2.8,
                  paddingBottom: () => 2.8
                }
              },
              {
                margin: [0, 4, 0, 0],
                table: {
                  widths: ['*', 'auto'],
                  body: [[
                    { text: 'Total (INR)', bold: true, fontSize: 11, color: '#111827' },
                    { text: formatINRPlain(finalGrand), bold: true, fontSize: 11, color: '#111827', alignment: 'right' }
                  ]]
                },
                layout: {
                  hLineWidth: (i, node) => (i === 0 || i === node.table.body.length ? 1.4 : 0),
                  vLineWidth: () => 0,
                  hLineColor: () => '#111827',
                  paddingLeft: () => 0,
                  paddingRight: () => 0,
                  paddingTop: () => 6,
                  paddingBottom: () => 6
                }
              },
              ...((amountPaid > 0 || dueAmount > 0)
                ? [{
                    margin: [0, 4, 0, 0],
                    table: {
                      widths: ['*', 'auto'],
                      body: [
                        [{ text: 'Amount Paid', fontSize: 8.5, color: '#4B5563' }, { text: `(${formatINRPlain(amountPaid)})`, alignment: 'right', fontSize: 8.5, color: '#111827' }],
                        [{ text: 'Due Amount', fontSize: 8.5, bold: true, color: '#111827' }, { text: formatINRPlain(dueAmount), alignment: 'right', fontSize: 8.5, bold: true, color: '#111827' }]
                      ]
                    },
                    layout: {
                      hLineWidth: () => 0,
                      vLineWidth: () => 0,
                      paddingLeft: () => 0,
                      paddingRight: () => 0,
                      paddingTop: () => 2,
                      paddingBottom: () => 2
                    }
                  }]
                : [])
            ]
          }
        ]
      }
    ]
  };
}

/**
 * Builds a true vector pdfmake document definition for the Official Letterhead
 * mirroring LetterheadModule's A4 preview.
 */
export function buildLetterheadPdfDefinition(form, formattedDate, options = {}) {
  if (!form) return null;
  const { logoDataUrl = null } = options;

  return {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: [40, 32, 40, 36],
    defaultStyle: {
      font: 'Roboto',
      fontSize: 10.5,
      color: '#111827',
      lineHeight: 1.5
    },
    footer: (currentPage, pageCount) => (
      pageCount > 1
        ? {
            text: `Page ${currentPage} of ${pageCount}`,
            alignment: 'right',
            fontSize: 8,
            color: '#6b7280',
            margin: [40, 6, 40, 0]
          }
        : null
    ),
    content: [
      {
        columns: [
          { width: 78, text: '' },
          {
            width: '*',
            alignment: 'center',
            stack: [
              { text: String(form.from_company || 'MURUGAN ENTERPRISES').toUpperCase(), bold: true, fontSize: 17, color: '#000000', letterSpacing: 0.6, margin: [0, 0, 0, 3] },
              ...(form.from_address_line1 ? [{ text: String(form.from_address_line1), fontSize: 9.5, color: '#111827' }] : []),
              ...(form.from_address_line2 ? [{ text: String(form.from_address_line2), fontSize: 9.5, color: '#111827' }] : []),
              ...(form.from_phone ? [{ text: String(form.from_phone), fontSize: 9.5, color: '#111827' }] : []),
              ...(form.from_email ? [{ text: String(form.from_email), fontSize: 9.5, color: '#111827', decoration: 'underline' }] : [])
            ]
          },
          logoDataUrl
            ? { width: 78, image: logoDataUrl, fit: [78, 78], alignment: 'right' }
            : { width: 78, text: '' }
        ],
        margin: [0, 0, 0, 12]
      },
      {
        canvas: [{ type: 'line', x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 2, lineColor: '#000000' }],
        margin: [0, 0, 0, 18]
      },
      {
        columns: [
          form.ref_no
            ? { width: '*', text: [{ text: 'Ref: ', bold: true }, { text: String(form.ref_no) }], fontSize: 10 }
            : { width: '*', text: '' },
          { width: 'auto', text: [{ text: 'Date: ', bold: true }, { text: String(formattedDate || '') }], fontSize: 10, alignment: 'right' }
        ],
        margin: [0, 0, 0, 16]
      },
      ...((form.to_name || form.to_address)
        ? [{
            margin: [0, 0, 0, 14],
            stack: [
              { text: 'To,', bold: true, fontSize: 10.5, margin: [0, 0, 0, 2] },
              ...(form.to_name ? [{ text: String(form.to_name), bold: true, fontSize: 10.5 }] : []),
              ...(form.to_address ? [{ text: String(form.to_address), fontSize: 10, color: '#374151' }] : [])
            ]
          }]
        : []),
      ...(form.subject
        ? [{
            margin: [0, 0, 0, 14],
            fontSize: 11,
            color: '#000000',
            text: [
              { text: 'Sub: ', bold: true },
              { text: String(form.subject), bold: true, decoration: 'underline' }
            ]
          }]
        : []),
      ...(form.salutation ? [{ text: String(form.salutation), bold: true, fontSize: 10.5, margin: [0, 0, 0, 10] }] : []),
      {
        text: String(form.body || ''),
        fontSize: 10.5,
        lineHeight: 1.6,
        color: '#111827',
        margin: [0, 0, 0, 32]
      },
      {
        unbreakable: true,
        columns: [
          { width: '*', text: '' },
          {
            width: 'auto',
            alignment: 'right',
            stack: [
              { text: String(form.signatory_title || 'For MURUGAN ENTERPRISES').toUpperCase(), bold: true, fontSize: 9.5, color: '#111827' },
              { text: 'Proprietor', bold: true, fontSize: 9, color: '#374151', margin: [0, 2, 0, 28] },
              { text: String(form.closing || 'Yours faithfully,'), fontSize: 10, color: '#111827' },
              { text: String(form.signatory_name || 'Sudhan M'), bold: true, fontSize: 10.5, color: '#000000', margin: [0, 2, 0, 0] }
            ]
          }
        ]
      }
    ]
  };
}
