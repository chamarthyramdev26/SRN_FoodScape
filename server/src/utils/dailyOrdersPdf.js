import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import { formatIstDateTime, formatIstTimeOnly } from './istTime.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOGO_PATH = path.resolve(__dirname, '../assets/srn-logo-circle.png');

function formatPdfMoney(value) {
  return `Rs. ${Number(value || 0).toFixed(2)}`;
}

function drawDailyTableHeader(doc, y) {
  doc.rect(36, y - 4, doc.page.width - 72, 20).fill('#171717');
  doc.fillColor('#F7F0E5').font('Helvetica-Bold').fontSize(8.5);
  doc.text('ORDER ID & TIME', 42, y + 2, { width: 108 });
  doc.text('CUSTOMER', 154, y + 2, { width: 92 });
  doc.text('ITEMS & QTY', 250, y + 2, { width: 140 });
  doc.text('PAYMENT', 394, y + 2, { width: 62 });
  doc.text('STATUS', 458, y + 2, { width: 52 });
  doc.text('TOTAL', 512, y + 2, { width: 44, align: 'right' });
  return y + 22;
}

/**
 * Generates an A4 multi-page Daily Orders PDF report for a single Asia/Kolkata date.
 */
export function generateDailyOrdersPdfBuffer({
  dateKey,
  dateLabel,
  orders = [],
  summary = {},
  restaurant = null,
}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 36 });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const brandName = (restaurant?.name || 'SRN FOODSCAPE').toUpperCase();
    const subtitle = restaurant
      ? `${restaurant.address || 'VIT-AP Main Gate'}${restaurant.contact_number ? ` • ${restaurant.contact_number}` : ''} • Daily Operations Report`
      : 'All Restaurants • Daily Operations Report';

    // 1. HEADER (Racing Red full-width band)
    doc.rect(0, 0, doc.page.width, 96).fill('#D71920');

    let textX = 36;
    if (fs.existsSync(LOGO_PATH)) {
      doc.image(LOGO_PATH, 36, 15, { fit: [66, 66] });
      textX = 114;
    }

    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(20)
      .text(brandName, textX, 22);

    doc
      .fillColor('#E9B84C')
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .text('SNACKS • REFRESH • NIBBLES', textX, 46);

    doc
      .fillColor('#F7F0E5')
      .font('Helvetica')
      .fontSize(8.5)
      .text(subtitle, textX, 60, { width: 230 });

    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(12)
      .text('DAILY ORDERS REPORT', 350, 26, { width: 209, align: 'right' });

    doc
      .fillColor('#E9B84C')
      .font('Helvetica-Bold')
      .fontSize(10)
      .text(dateLabel || dateKey, 350, 44, { width: 209, align: 'right' });

    doc
      .fillColor('#F7F0E5')
      .font('Helvetica')
      .fontSize(8)
      .text(`Generated: ${formatIstDateTime()} IST`, 350, 62, {
        width: 209,
        align: 'right',
      });

    // 2. DAILY SUMMARY PANEL (Warm Ivory)
    let y = 112;
    doc.roundedRect(36, y, doc.page.width - 72, 68, 6).fill('#F7F0E5');

    doc.fillColor('#171717').font('Helvetica-Bold').fontSize(9.5);
    doc.text('DAILY SUMMARY (IST)', 48, y + 10);

    doc.font('Helvetica').fontSize(8.5).fillColor('#5C554E');
    doc.text(`Total Orders: `, 48, y + 28, { continued: true });
    doc.font('Helvetica-Bold').fillColor('#171717').text(`${summary.totalOrders ?? orders.length}   `, { continued: true });
    doc.font('Helvetica').fillColor('#5C554E').text(`Completed: `, { continued: true });
    doc.font('Helvetica-Bold').fillColor('#171717').text(`${summary.completedOrders ?? 0}   `, { continued: true });
    doc.font('Helvetica').fillColor('#5C554E').text(`Cancelled: `, { continued: true });
    doc.font('Helvetica-Bold').fillColor('#171717').text(`${summary.cancelledOrders ?? 0}   `, { continued: true });
    doc.font('Helvetica').fillColor('#5C554E').text(`Pending: `, { continued: true });
    doc.font('Helvetica-Bold').fillColor('#171717').text(`${summary.pendingOrders ?? 0}`);

    doc.font('Helvetica').fillColor('#5C554E');
    doc.text(`Total Order Value: `, 48, y + 46, { continued: true });
    doc.font('Helvetica-Bold').fillColor('#D71920').text(`${formatPdfMoney(summary.totalOrderValue)}   `, { continued: true });
    doc.font('Helvetica').fillColor('#5C554E').text(`Paid Amount: `, { continued: true });
    doc.font('Helvetica-Bold').fillColor('#171717').text(`${formatPdfMoney(summary.paidAmount)}   `, { continued: true });
    doc.font('Helvetica').fillColor('#5C554E').text(`Pending Payment: `, { continued: true });
    doc.font('Helvetica-Bold').fillColor('#171717').text(`${formatPdfMoney(summary.pendingPaymentAmount)}`);

    y += 84;

    // 3. ORDERS TABLE WITH REPEATED HEADERS ON NEW PAGES
    y = drawDailyTableHeader(doc, y);

    const pageBottom = doc.page.height - 54;

    orders.forEach((order, idx) => {
      const itemsText = (order.order_items || [])
        .map((it) => `${it.quantity}x ${it.product_name_snapshot}`)
        .join(', ') || '—';

      doc.font('Helvetica').fontSize(8);
      const itemsHeight = doc.heightOfString(itemsText, { width: 140 });
      const rowHeight = Math.max(28, itemsHeight + 10);

      if (y + rowHeight > pageBottom) {
        doc.addPage();
        y = 36;
        y = drawDailyTableHeader(doc, y);
      }

      if (idx % 2 === 1) {
        doc.rect(36, y - 3, doc.page.width - 72, rowHeight).fill('#FCF9F4');
      }

      const timeStr = formatIstTimeOnly(order.created_at);
      doc.fillColor('#D71920').font('Helvetica-Bold').fontSize(8);
      doc.text(order.order_code, 42, y, { width: 108 });
      doc.fillColor('#5C554E').font('Helvetica').fontSize(7.5);
      doc.text(timeStr, 42, y + 11, { width: 108 });

      doc.fillColor('#171717').font('Helvetica-Bold').fontSize(8);
      doc.text(order.customer_name || 'Customer', 154, y, { width: 92 });
      doc.fillColor('#5C554E').font('Helvetica').fontSize(7.5);
      doc.text(order.customer_mobile || '', 154, y + 11, { width: 92 });

      doc.fillColor('#171717').font('Helvetica').fontSize(8);
      doc.text(itemsText, 250, y, { width: 140 });

      doc.fillColor('#171717').font('Helvetica').fontSize(7.5);
      doc.text(`${order.payment_preference || 'Cash'}`, 394, y, { width: 62 });
      doc.fillColor(order.payment_status === 'PAID' ? '#15803D' : '#5C554E').font('Helvetica-Bold').fontSize(7.5);
      doc.text(`${order.payment_status || 'PENDING'}`, 394, y + 10, { width: 62 });

      doc.fillColor('#171717').font('Helvetica-Bold').fontSize(7.5);
      doc.text(order.order_status || 'PENDING', 458, y + 4, { width: 52 });

      doc.fillColor('#171717').font('Helvetica-Bold').fontSize(8.5);
      doc.text(formatPdfMoney(order.total_amount), 512, y + 2, {
        width: 44,
        align: 'right',
      });

      const sepY = y + rowHeight - 3;
      doc
        .moveTo(36, sepY)
        .lineTo(doc.page.width - 36, sepY)
        .strokeColor('#E6DFD3')
        .lineWidth(0.5)
        .stroke();

      y += rowHeight + 2;
    });

    // 4. FOOTER TOTAL BAR
    if (y + 34 > pageBottom) {
      doc.addPage();
      y = 36;
    }

    doc.roundedRect(36, y + 6, doc.page.width - 72, 26, 4).fill('#171717');
    doc.fillColor('#E9B84C').font('Helvetica-Bold').fontSize(9);
    doc.text(
      `TOTAL (${orders.length} ORDERS): ${formatPdfMoney(summary.totalOrderValue)}   |   PAID: ${formatPdfMoney(summary.paidAmount)}   |   PENDING: ${formatPdfMoney(summary.pendingPaymentAmount)}`,
      46,
      y + 14,
      { width: doc.page.width - 92, align: 'right' }
    );

    doc.end();
  });
}
