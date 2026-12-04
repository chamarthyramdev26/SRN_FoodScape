import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import { formatIstDateTime } from './istTime.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOGO_PATH = path.resolve(__dirname, '../assets/srn-logo-circle.png');

function drawTableHeader(doc, y) {
  doc.fillColor('#171717').font('Helvetica-Bold').fontSize(10);
  doc.text('ITEM & ADD-ONS', 48, y);
  doc.text('QTY', 330, y, { width: 45, align: 'right' });
  doc.text('UNIT PRICE', 385, y, { width: 78, align: 'right' });
  doc.text('TOTAL', 470, y, { width: 77, align: 'right' });

  const lineY = y + 16;
  doc
    .moveTo(48, lineY)
    .lineTo(doc.page.width - 48, lineY)
    .strokeColor('#171717')
    .lineWidth(1)
    .stroke();

  return lineY + 10;
}

/**
 * Generates a branded restaurant bill PDF receipt buffer
 * from verified database order data.
 */
export function generateOrderReceiptBuffer(order, items = [], restaurant = null) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const brandName = (restaurant?.name || 'SRN FOODSCAPE').toUpperCase();
    const contactLine = restaurant?.contact_number
      ? `Contact: ${restaurant.contact_number}${restaurant.address ? ` • ${restaurant.address}` : ''}`
      : 'BIG FLAVOURS. BOLD REFRESHMENT.';

    // 1. HEADER (Racing Red full-width band)
    doc.rect(0, 0, doc.page.width, 108).fill('#D71920');

    let textX = 48;
    if (fs.existsSync(LOGO_PATH)) {
      // Preserve circular aspect ratio without stretching/distorting
      doc.image(LOGO_PATH, 48, 16, { fit: [76, 76] });
      textX = 136;
    }

    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(22)
      .text(brandName, textX, 26);

    doc
      .fillColor('#E9B84C')
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .text('SNACKS  •  REFRESH  •  NIBBLES', textX, 54);

    doc
      .fillColor('#F7F0E5')
      .font('Helvetica')
      .fontSize(8.5)
      .text(contactLine, textX, 70, { width: 250 });

    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(12)
      .text('ORDER RECEIPT', doc.page.width - 180, 32, {
        width: 132,
        align: 'right',
      });

    doc
      .fillColor('#F7F0E5')
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .text(order.order_code, doc.page.width - 210, 52, {
        width: 162,
        align: 'right',
      });

    let y = 128;

    // 2. ORDER INFORMATION (Warm Ivory panel)
    doc.roundedRect(48, y, doc.page.width - 96, 134, 8).fill('#F7F0E5');

    const labelX = 64;
    const valueX = 185;
    const paymentStatus = order.payment_status === 'PAID' ? 'PAID' : order.payment_status || 'PENDING';

    doc.fillColor('#171717').font('Helvetica-Bold').fontSize(9.5);
    doc.text('ORDER ID:', labelX, y + 14);
    doc.font('Helvetica').text(order.order_code, valueX, y + 14);

    doc.font('Helvetica-Bold').text('DATE & TIME (IST):', labelX, y + 33);
    doc.font('Helvetica').text(formatIstDateTime(order.created_at), valueX, y + 33);

    doc.font('Helvetica-Bold').text('CUSTOMER:', labelX, y + 52);
    doc
      .font('Helvetica')
      .text(`${order.customer_name} (${order.customer_mobile})`, valueX, y + 52);

    doc.font('Helvetica-Bold').text('PICKUP LOCATION:', labelX, y + 71);
    doc
      .font('Helvetica-Bold')
      .fillColor('#D71920')
      .text(order.pickup_location || 'VIT-AP Main Gate', valueX, y + 71);

    doc.fillColor('#171717').font('Helvetica-Bold').text('PAYMENT METHOD:', labelX, y + 90);
    doc
      .font('Helvetica')
      .text(`${order.payment_preference} (Payable on Collection)`, valueX, y + 90);

    doc.font('Helvetica-Bold').text('PAYMENT STATUS:', labelX, y + 109);
    doc
      .font('Helvetica-Bold')
      .fillColor(paymentStatus === 'PAID' ? '#15803D' : '#D71920')
      .text(paymentStatus, valueX, y + 109);

    y += 154;

    // 3. ITEM TABLE
    y = drawTableHeader(doc, y);

    for (const item of items) {
      const addons = Array.isArray(item.addons_snapshot) ? item.addons_snapshot : [];
      const rowHeight = addons.length > 0 ? 34 : 22;

      if (y + rowHeight > doc.page.height - 130) {
        doc.addPage();
        y = 48;
        y = drawTableHeader(doc, y);
      }

      const name = item.product_name_snapshot || item.name || 'Menu Item';
      const qty = Number(item.quantity || 1);
      const unitPrice = Number(item.unit_final_price ?? item.unit_base_price ?? 0);
      const lineTotal = Number(item.line_total ?? unitPrice * qty);

      doc.fillColor('#171717').font('Helvetica-Bold').fontSize(9.5);
      doc.text(name, 48, y, { width: 274 });
      doc.font('Helvetica').text(String(qty), 330, y, { width: 45, align: 'right' });
      doc.text(`INR ${unitPrice.toFixed(2)}`, 385, y, { width: 78, align: 'right' });
      doc.font('Helvetica-Bold').text(`INR ${lineTotal.toFixed(2)}`, 470, y, {
        width: 77,
        align: 'right',
      });

      y += 15;

      if (addons.length > 0) {
        const addonText = addons
          .map((a) => `+ ${a.name} (INR ${Number(a.price || 0).toFixed(2)})`)
          .join(', ');
        doc
          .fillColor('#5C554E')
          .font('Helvetica')
          .fontSize(8.5)
          .text(addonText, 56, y, { width: 266 });
        y += 13;
      }

      doc
        .moveTo(48, y + 2)
        .lineTo(doc.page.width - 48, y + 2)
        .strokeColor('#E5E7EB')
        .lineWidth(0.5)
        .stroke();

      y += 8;
    }

    // Ensure Total + Footer fit cleanly on the current page
    if (y + 110 > doc.page.height - 48) {
      doc.addPage();
      y = 48;
    }

    y += 6;
    doc
      .moveTo(48, y)
      .lineTo(doc.page.width - 48, y)
      .strokeColor('#D71920')
      .lineWidth(1.5)
      .stroke();
    y += 14;

    // 4. TOTAL SECTION (with optional Subtotal & Discount)
    const discountAmount = Number(order.discount_amount || 0);
    const subtotalAmount = Number(order.subtotal ?? order.total_amount ?? 0);
    const finalTotal = Number(order.total_amount ?? subtotalAmount);

    if (discountAmount > 0) {
      doc.fillColor('#5C554E').font('Helvetica').fontSize(10);
      doc.text('SUBTOTAL', 48, y);
      doc.text(`INR ${subtotalAmount.toFixed(2)}`, 380, y, {
        width: 167,
        align: 'right',
      });
      y += 16;

      doc.fillColor('#15803D').font('Helvetica-Bold').fontSize(10);
      const discountLabel = order.applied_offer_code
        ? `DISCOUNT (${order.applied_offer_code})`
        : 'DISCOUNT';
      doc.text(discountLabel, 48, y);
      doc.text(`- INR ${discountAmount.toFixed(2)}`, 380, y, {
        width: 167,
        align: 'right',
      });
      y += 20;
    }

    doc.fillColor('#171717').font('Helvetica-Bold').fontSize(12.5);
    doc.text('TOTAL PAYABLE ON COLLECTION', 48, y);
    doc
      .fillColor('#D71920')
      .fontSize(14.5)
      .text(`INR ${finalTotal.toFixed(2)}`, 380, y - 1, {
        width: 167,
        align: 'right',
      });

    y += 32;

    // 5. FOOTER INSTRUCTIONS
    doc
      .fillColor('#5C554E')
      .font('Helvetica')
      .fontSize(9)
      .text(
        'Tell your name and Order ID at VIT-AP Main Gate. Payment is collected via UPI or Cash while receiving your order.',
        48,
        y,
        { width: doc.page.width - 96 }
      );

    doc.end();
  });
}
