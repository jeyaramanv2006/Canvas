import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

/**
 * Waits for all images inside a DOM element to finish loading (or fail gracefully)
 * so html2canvas captures logos and watermarks cleanly.
 */
async function waitForImages(root) {
  const imgs = Array.from(root.querySelectorAll('img'));
  if (!imgs.length) return;
  await Promise.all(
    imgs.map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise((resolve) => {
        img.onload = resolve;
        img.onerror = resolve;
      });
    })
  );
}

/**
 * Captures a DOM element with html2canvas and writes it directly to an A4 jsPDF
 * with exact aspect-ratio scaling and multi-page support if needed.
 */
export async function downloadElementAsPdf(target, filename = 'document.pdf') {
  if (!target) return;

  await waitForImages(target);

  const renderWidth = Math.max(target.offsetWidth || 710, target.scrollWidth || 710, 710);

  const canvas = await html2canvas(target, {
    scale: 2,
    useCORS: true,
    allowTaint: true,
    backgroundColor: '#ffffff',
    logging: false,
    width: renderWidth,
    windowWidth: renderWidth,
    scrollX: 0,
    scrollY: 0
  });

  const imgData = canvas.toDataURL('image/png', 1.0);
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true
  });

  const pageWidth = pdf.internal.pageSize.getWidth();   // 210mm
  const pageHeight = pdf.internal.pageSize.getHeight(); // 297mm
  const marginX = 6;
  const marginY = 6;
  const printableWidth = pageWidth - marginX * 2;       // 198mm
  const printableHeight = pageHeight - marginY * 2;     // 285mm

  const imgHeight = (canvas.height * printableWidth) / canvas.width;

  let heightLeft = imgHeight;
  let position = marginY;

  pdf.addImage(imgData, 'PNG', marginX, position, printableWidth, imgHeight, undefined, 'FAST');
  heightLeft -= printableHeight;

  while (heightLeft > 1) {
    position = marginY - (imgHeight - heightLeft);
    pdf.addPage();
    pdf.addImage(imgData, 'PNG', marginX, position, printableWidth, imgHeight, undefined, 'FAST');
    heightLeft -= printableHeight;
  }

  pdf.save(filename);
}

/**
 * Renders an A4 HTML string inside a clean isolated container offscreen and directly
 * downloads it as a PDF file matching the preview 1:1.
 */
export async function downloadA4HtmlAsPdf(htmlString, filename = 'document.pdf') {
  if (!htmlString) return;
  const wrapper = document.createElement('div');
  wrapper.style.position = 'fixed';
  wrapper.style.left = '-99999px';
  wrapper.style.top = '0';
  wrapper.style.width = '710px';
  wrapper.style.background = '#ffffff';
  wrapper.style.margin = '0';
  wrapper.style.padding = '0';
  wrapper.style.boxSizing = 'border-box';
  wrapper.style.zIndex = '-1';
  wrapper.innerHTML = htmlString;
  document.body.appendChild(wrapper);

  try {
    const el = wrapper.firstElementChild || wrapper;
    await downloadElementAsPdf(el, filename);
  } finally {
    if (document.body.contains(wrapper)) {
      document.body.removeChild(wrapper);
    }
  }
}

/**
 * Prints an A4 HTML string cleanly via an isolated hidden iframe.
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
          * { box-sizing: border-box !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          html, body { margin: 0; padding: 0; background: #ffffff; width: 100%; }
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
