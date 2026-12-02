import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';
import {
  buildSalesDocumentPdfDefinition,
  buildPurchaseBillPdfDefinition,
  buildLetterheadPdfDefinition
} from './documentTemplates';

let fontsInitialized = false;

function ensurePdfMakeFonts() {
  if (fontsInitialized) return;
  if (pdfFonts) {
    if (typeof pdfMake.addVirtualFileSystem === 'function') {
      pdfMake.addVirtualFileSystem(pdfFonts);
    } else if (pdfFonts?.pdfMake?.vfs) {
      pdfMake.vfs = pdfFonts.pdfMake.vfs;
    } else {
      pdfMake.vfs = pdfFonts;
    }
  }
  pdfMake.fonts = {
    ...(pdfMake.fonts || {}),
    Roboto: {
      normal: 'Roboto-Regular.ttf',
      bold: 'Roboto-Medium.ttf',
      italics: 'Roboto-Italic.ttf',
      bolditalics: 'Roboto-MediumItalic.ttf'
    }
  };
  fontsInitialized = true;
}

const imageDataUrlCache = new Map();

/**
 * Fetches an image URL (relative asset or CORS-enabled URL) and converts it to a
 * base64 data URL for safe vector PDF embedding via pdfmake. Returns null on failure.
 */
export async function fetchImageAsDataUrl(src) {
  if (!src || typeof src !== 'string') return null;
  if (src.startsWith('data:image/')) return src;
  if (imageDataUrlCache.has(src)) return imageDataUrlCache.get(src);

  try {
    const response = await fetch(src, { mode: 'cors' });
    if (!response.ok) return null;
    const blob = await response.blob();
    const dataUrl = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
    if (dataUrl) imageDataUrlCache.set(src, dataUrl);
    return dataUrl;
  } catch {
    return null;
  }
}

/**
 * Generates and downloads a true vector PDF from a pdfmake document definition.
 */
export async function downloadPdfDefinition(docDefinition, filename = 'document.pdf') {
  if (!docDefinition) return;
  ensurePdfMakeFonts();
  const safeName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  await pdfMake.createPdf(docDefinition).download(safeName);
}

/**
 * Generates a base64 PDF string for email attachments using pdfmake.
 */
export async function generateDocPdfBase64(doc, docType = 'quote', vendorsList = []) {
  if (!doc) return { base64: null, filename: 'Document.pdf' };
  ensurePdfMakeFonts();
  const logoDataUrl = await fetchImageAsDataUrl('/assets/logo_printing_crop.png');
  if (docType === 'purchase') {
    const definition = buildPurchaseBillPdfDefinition(doc, vendorsList, { logoDataUrl });
    const base64 = await pdfMake.createPdf(definition).getBase64();
    const filename = `Purchase_${doc.invoiceNumber || doc.id || 'Bill'}.pdf`;
    return { base64, filename };
  }
  const signatureDataUrl = doc.signature_url ? await fetchImageAsDataUrl(doc.signature_url) : null;
  const definition = buildSalesDocumentPdfDefinition(doc, docType, { logoDataUrl, signatureDataUrl });
  const isProforma = docType === 'proforma' || docType === 'proforma_invoice';
  const prefix = isProforma ? 'Proforma' : docType === 'invoice' ? 'Invoice' : 'Quotation';
  const filename = `${prefix}_${doc.id || doc.doc_number || 'Document'}.pdf`;
  const base64 = await pdfMake.createPdf(definition).getBase64();
  return { base64, filename };
}

/**
 * Generates and downloads a vector PDF for Quotation, Proforma Invoice, or Tax Invoice.
 */
export async function downloadSalesDocAsPdf(doc, docType = 'quote', filename) {
  if (!doc) return;
  const logoDataUrl = await fetchImageAsDataUrl('/assets/logo_printing_crop.png');
  const signatureDataUrl = doc.signature_url ? await fetchImageAsDataUrl(doc.signature_url) : null;
  const definition = buildSalesDocumentPdfDefinition(doc, docType, { logoDataUrl, signatureDataUrl });
  const isProforma = docType === 'proforma' || docType === 'proforma_invoice';
  const prefix = isProforma ? 'Proforma' : docType === 'invoice' ? 'Invoice' : 'Quotation';
  const targetName = filename || `${prefix}_${doc.id || doc.doc_number || 'Document'}.pdf`;
  await downloadPdfDefinition(definition, targetName);
}

/**
 * Generates and downloads a vector PDF for a Purchase Bill.
 */
export async function downloadPurchaseBillAsPdf(bill, vendorsList = [], filename) {
  if (!bill) return;
  const logoDataUrl = await fetchImageAsDataUrl('/assets/logo_printing_crop.png');
  const definition = buildPurchaseBillPdfDefinition(bill, vendorsList, { logoDataUrl });
  const targetName = filename || `Purchase_${bill.invoiceNumber || bill.id || 'Bill'}.pdf`;
  await downloadPdfDefinition(definition, targetName);
}

/**
 * Generates and downloads a vector PDF for an Official Letterhead.
 */
export async function downloadLetterheadAsPdf(form, formattedDate, filename) {
  if (!form) return;
  const logoDataUrl = await fetchImageAsDataUrl('/assets/logo_printing_crop.png');
  const definition = buildLetterheadPdfDefinition(form, formattedDate, { logoDataUrl });
  const safeRef = (form.ref_no || 'Letterhead').replace(/[^a-zA-Z0-9-_]/g, '_');
  await downloadPdfDefinition(definition, filename || `${safeRef}.pdf`);
}

/**
 * Prints an A4 HTML string cleanly via an isolated hidden iframe with strict
 * page-break and repeating table header rules.
 */
export function printA4Html(htmlString, title = 'Document') {
  if (!htmlString) return;
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '210mm';
  iframe.style.height = '297mm';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  document.body.appendChild(iframe);

  const pri = iframe.contentWindow;
  pri.document.open();
  pri.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>${title}</title>
        <style>
          @page { size: A4 portrait; margin: 6mm; }
          *, *::before, *::after {
            box-sizing: border-box !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          html, body { margin: 0; padding: 0; background: #ffffff; width: 100%; }
          thead { display: table-header-group; }
          tfoot { display: table-footer-group; }
          tr, .no-break { break-inside: avoid; page-break-inside: avoid; }
        </style>
      </head>
      <body>${htmlString}</body>
    </html>
  `);
  pri.document.close();

  const imgs = Array.from(pri.document.querySelectorAll('img'));
  Promise.all(
    imgs.map((img) => (img.complete ? Promise.resolve() : new Promise((res) => { img.onload = res; img.onerror = res; })))
  ).then(() => {
    setTimeout(() => {
      pri.focus();
      pri.print();
      setTimeout(() => {
        if (document.body.contains(iframe)) document.body.removeChild(iframe);
      }, 1500);
    }, 200);
  });
}
