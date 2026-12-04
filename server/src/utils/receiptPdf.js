import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import { formatIstDateTime } from './istTime.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOGO_PATH = path.resolve(__dirname, '../assets/srn-logo-circle.png');

function drawTableHeader(doc, y) {
  const tableWidth = doc.page.width - 96;
  doc.roundedRect(48, y, tableWidth, 24, 4).fill('#171717');
  doc.fillColor('#E9B84C').font('Helvetica-Bold').fontSize(8.5);
  doc.text('ITEM & CUSTOMIZATIONS', 60, y + 8, { width: 255 });
  doc.text('QTY', 325, y + 8, { width: 42, align: 'right' });
  doc.text('RATE', 375, y + 8, { width: 78, align: 'right' });
  doc.text('AMOUNT', 460, y + 8, { width: 75, align: 'right' });
  return y + 34;
}

/**
 * Generates a 5-star luxury restaurant bill PDF receipt buffer
 * from verified database order data.
 */
export function generateOrderReceiptBuffer(order, items = [], restaurant = null) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width;
    const contentWidth = pageWidth - 96;
    const brandName = (restaurant?.name || 'SRN FOODSCAPE').toUpperCase();
    const contactLine = restaurant?.contact_number
      ? `Contact: ${restaurant.contact_number}${restaurant.address ? `  •  ${restaurant.address}` : ''}`
      : 'VIT-AP Main Gate  •  Prepared Fresh to Order';

    // 1. LUXURY OBSIDIAN & GOLD HEADER
    doc.rect(0, 0, pageWidth, 114).fill('#171717');
    doc.rect(0, 114, pageWidth, 3).fill('#E9B84C');
    doc.rect(0, 117, pageWidth, 2).fill('#D71920');

    let textX = 48;
    if (fs.existsSync(LOGO_PATH)) {
      doc.image(LOGO_PATH, 48, 20, { fit: [74, 74] });
      textX = 136;
    }

    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(20)
      .text(brandName, textX, 26, { width: 235 });

    doc
      .fillColor('#E9B84C')
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .text('SNACKS   •   REFRESH   •   NIBBLES', textX, 53);

    doc
      .fillColor('#D6CFC4')
      .font('Helvetica')
      .fontSize(8.5)
      .text(contactLine, textX, 70, { width: 245 });

    // Right-aligned Guest Receipt & Order Code Pill
    doc
      .fillColor('#E9B84C')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('GUEST RECEIPT', pageWidth - 208, 26, {
        width: 160,
        align: 'right',
      });

    doc.roundedRect(pageWidth - 216, 44, 168, 28, 6).fill('#D71920');
    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .text(order.order_code, pageWidth - 210, 53, {
        width: 156,
        align: 'center',
      });

    doc
      .fillColor('#D6CFC4')
      .font('Helvetica')
      .fontSize(7.5)
      .text(`${formatIstDateTime(order.created_at)} IST`, pageWidth - 216, 80, {
        width: 168,
        align: 'right',
      });

    let y = 138;

    // 2. TWO-COLUMN GUEST & COLLECTION DETAILS CARD
    doc
      .roundedRect(48, y, contentWidth, 96, 8)
      .fillAndStroke('#FBF7F0', '#E5DCCB');

    // Subtle vertical divider
    const midX = 48 + contentWidth / 2;
    doc
      .moveTo(midX, y + 14)
      .lineTo(midX, y + 82)
      .strokeColor('#E5DCCB')
      .lineWidth(0.75)
      .stroke();

    const leftX = 64;
    const rightX = midX + 16;
    const paymentStatus =
      order.payment_status === 'PAID' ? 'PAID' : order.payment_status || 'PENDING';

    // Left column
    doc.fillColor('#8A8178').font('Helvetica-Bold').fontSize(7.5);
    doc.text('GUEST NAME & CONTACT', leftX, y + 14);
    doc.fillColor('#171717').font('Helvetica-Bold').fontSize(10);
    doc.text(`${order.customer_name}`, leftX, y + 25, { width: 215 });
    doc.fillColor('#5C554E').font('Helvetica').fontSize(9);
    doc.text(order.customer_mobile || '', leftX, y + 39);

    doc.fillColor('#8A8178').font('Helvetica-Bold').fontSize(7.5);
    doc.text('ORDER REFERENCE', leftX, y + 58);
    doc.fillColor('#171717').font('Helvetica-Bold').fontSize(9.5);
    doc.text(order.order_code, leftX, y + 69);

    // Right column
    doc.fillColor('#8A8178').font('Helvetica-Bold').fontSize(7.5);
    doc.text('COLLECTION POINT', rightX, y + 14);
    doc.fillColor('#D71920').font('Helvetica-Bold').fontSize(9.5);
    doc.text(order.pickup_location || 'VIT-AP Main Gate', rightX, y + 25, { width: 215 });

    doc.fillColor('#8A8178').font('Helvetica-Bold').fontSize(7.5);
    doc.text('PAYMENT DETAILS', rightX, y + 52);
    doc.fillColor('#171717').font('Helvetica').fontSize(9);
    doc.text(`${order.payment_preference} (Payable on Collection)`, rightX, y + 63);
    doc
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor(paymentStatus === 'PAID' ? '#15803D' : '#D71920')
      .text(`Status: ${paymentStatus}`, rightX, y + 76);

    y += 116;

    // 3. ITEMIZED BILL TABLE
    y = drawTableHeader(doc, y);

    for (const item of items) {
      const addons = Array.isArray(item.addons_snapshot) ? item.addons_snapshot : [];
      const rowHeight = addons.length > 0 ? 36 : 24;

      if (y + rowHeight > doc.page.height - 155) {
        doc.addPage();
        y = 48;
        y = drawTableHeader(doc, y);
      }

      const name = item.product_name_snapshot || item.name || 'Menu Item';
      const qty = Number(item.quantity || 1);
      const unitPrice = Number(item.unit_final_price ?? item.unit_base_price ?? 0);
      const lineTotal = Number(item.line_total ?? unitPrice * qty);

      doc.fillColor('#171717').font('Helvetica-Bold').fontSize(9.5);
      doc.text(name, 60, y, { width: 255 });
      doc.font('Helvetica').text(String(qty), 325, y, { width: 42, align: 'right' });
      doc.text(`INR ${unitPrice.toFixed(2)}`, 375, y, { width: 78, align: 'right' });
      doc.font('Helvetica-Bold').text(`INR ${lineTotal.toFixed(2)}`, 460, y, {
        width: 75,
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
          .fontSize(8)
          .text(addonText, 68, y, { width: 247 });
        y += 13;
      }

      doc
        .moveTo(48, y + 3)
        .lineTo(pageWidth - 48, y + 3)
        .strokeColor('#EAE4DA')
        .lineWidth(0.5)
        .stroke();

      y += 9;
    }

    // Ensure Summary & Footer fit cleanly
    if (y + 150 > doc.page.height - 48) {
      doc.addPage();
      y = 48;
    }

    y += 8;

    // 4. LUXURY SUMMARY & TOTAL BOX
    const discountAmount = Number(order.discount_amount || 0);
    const subtotalAmount = Number(order.subtotal ?? order.total_amount ?? 0);
    const finalTotal = Number(order.total_amount ?? subtotalAmount);
    const boxHeight = discountAmount > 0 ? 78 : 44;

    doc
      .roundedRect(48, y, contentWidth, boxHeight, 8)
      .fillAndStroke('#FBF7F0', '#E5DCCB');
    doc.rect(48, y, contentWidth, 3).fill('#D71920');

    let sumY = y + 14;
    if (discountAmount > 0) {
      doc.fillColor('#5C554E').font('Helvetica').fontSize(9.5);
      doc.text('SUBTOTAL', 64, sumY);
      doc.text(`INR ${subtotalAmount.toFixed(2)}`, 360, sumY, {
        width: 175,
        align: 'right',
      });
      sumY += 16;

      doc.fillColor('#15803D').font('Helvetica-Bold').fontSize(9.5);
      const discountLabel = order.applied_offer_code
        ? `DISCOUNT (${order.applied_offer_code})`
        : 'DISCOUNT';
      doc.text(discountLabel, 64, sumY);
      doc.text(`- INR ${discountAmount.toFixed(2)}`, 360, sumY, {
        width: 175,
        align: 'right',
      });
      sumY += 20;
    }

    doc.fillColor('#171717').font('Helvetica-Bold').fontSize(12);
    doc.text('TOTAL PAYABLE ON COLLECTION', 64, sumY);
    doc
      .fillColor('#D71920')
      .fontSize(14.5)
      .text(`INR ${finalTotal.toFixed(2)}`, 360, sumY - 2, {
        width: 175,
        align: 'right',
      });

    y += boxHeight + 18;

    // 5. HOSPITALITY HANDOVER FOOTER CARD
    doc.roundedRect(48, y, contentWidth, 44, 6).fill('#FBF7F0');
    doc.rect(48, y, 4, 44).fill('#E9B84C');

    doc
      .fillColor('#171717')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text(
        'Tell your name and Order ID at VIT-AP Main Gate. Payment is collected via UPI or Cash while receiving your order.',
        62,
        y + 10,
        { width: contentWidth - 26 }
      );

    y += 56;
    doc
      .fillColor('#8A8178')
      .font('Helvetica')
      .fontSize(8)
      .text(`Thank you for ordering with ${brandName}  •  Crafted fresh to order`, 48, y, {
        width: contentWidth,
        align: 'center',
      });

    doc.end();
  });
}
