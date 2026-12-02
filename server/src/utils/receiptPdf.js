import PDFDocument from 'pdfkit';
import { formatIstDateTime } from './istTime.js';

/**
 * Generates a branded SRN FOODSCAPE PDF receipt buffer from verified DB order data.
 */
export function generateOrderReceiptBuffer(order, items = []) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header band (Racing Red)
    doc.rect(0, 0, doc.page.width, 108).fill('#D71920');

    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(24)
      .text('SRN FOODSCAPE', 48, 28);

    doc
      .fillColor('#E9B84C')
      .font('Helvetica-Bold')
      .fontSize(10)
      .text('SNACKS  •  REFRESH  •  NIBBLES', 48, 58);

    doc
      .fillColor('#F7F0E5')
      .font('Helvetica')
      .fontSize(9)
      .text('BIG FLAVOURS. BOLD REFRESHMENT.', 48, 74);

    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(12)
      .text('ORDER RECEIPT', doc.page.width - 180, 34, {
        width: 132,
        align: 'right',
      });

    doc
      .fillColor('#F7F0E5')
      .font('Helvetica')
      .fontSize(9)
      .text(order.order_code, doc.page.width - 210, 54, {
        width: 162,
        align: 'right',
      });

    let y = 132;

    // Order & Customer Info Box (Warm Ivory)
    doc.roundedRect(48, y, doc.page.width - 96, 118, 8).fill('#F7F0E5');

    doc.fillColor('#171717').font('Helvetica-Bold').fontSize(10);
    doc.text('ORDER ID:', 64, y + 16);
    doc.font('Helvetica').text(order.order_code, 165, y + 16);

    doc.font('Helvetica-Bold').text('DATE & TIME (IST):', 64, y + 36);
    doc.font('Helvetica').text(formatIstDateTime(order.created_at), 165, y + 36);

    doc.font('Helvetica-Bold').text('CUSTOMER:', 64, y + 56);
    doc
      .font('Helvetica')
      .text(`${order.customer_name} (${order.customer_mobile})`, 165, y + 56);

    doc.font('Helvetica-Bold').text('PICKUP LOCATION:', 64, y + 76);
    doc.font('Helvetica-Bold').fillColor('#D71920').text('VIT-AP Main Gate', 165, y + 76);

    doc.fillColor('#171717').font('Helvetica-Bold').text('PAYMENT:', 64, y + 96);
    doc
      .font('Helvetica')
      .text(
        `${order.payment_preference} (Payable on Collection)  •  Status: ${order.payment_status || 'PENDING'}`,
        165,
        y + 96
      );

    y += 142;

    // Items Table Header
    doc.fillColor('#171717').font('Helvetica-Bold').fontSize(11);
    doc.text('ITEM & ADD-ONS', 48, y);
    doc.text('QTY', 340, y, { width: 45, align: 'right' });
    doc.text('UNIT PRICE', 395, y, { width: 70, align: 'right' });
    doc.text('TOTAL', 475, y, { width: 72, align: 'right' });

    y += 18;
    doc.moveTo(48, y).lineTo(doc.page.width - 48, y).strokeColor('#171717').lineWidth(1).stroke();
    y += 12;

    // Items Rows
    for (const item of items) {
      if (y > doc.page.height - 150) {
        doc.addPage();
        y = 56;
      }

      const name = item.product_name_snapshot || item.name || 'Menu Item';
      const qty = Number(item.quantity || 1);
      const unitPrice = Number(item.unit_final_price ?? item.unit_base_price ?? 0);
      const lineTotal = Number(item.line_total ?? unitPrice * qty);

      doc.fillColor('#171717').font('Helvetica-Bold').fontSize(10);
      doc.text(name, 48, y, { width: 280 });
      doc.font('Helvetica').text(String(qty), 340, y, { width: 45, align: 'right' });
      doc.text(`INR ${unitPrice.toFixed(2)}`, 395, y, { width: 70, align: 'right' });
      doc.font('Helvetica-Bold').text(`INR ${lineTotal.toFixed(2)}`, 475, y, {
        width: 72,
        align: 'right',
      });

      y += 16;

      const addons = Array.isArray(item.addons_snapshot) ? item.addons_snapshot : [];
      if (addons.length > 0) {
        const addonText = addons
          .map((a) => `+ ${a.name} (INR ${Number(a.price || 0).toFixed(2)})`)
          .join(', ');
        doc
          .fillColor('#5C554E')
          .font('Helvetica')
          .fontSize(8.5)
          .text(addonText, 56, y, { width: 272 });
        y += 14;
      }

      y += 6;
    }

    y += 8;
    doc.moveTo(48, y).lineTo(doc.page.width - 48, y).strokeColor('#D71920').lineWidth(1.5).stroke();
    y += 16;

    // Total Payable
    doc.fillColor('#171717').font('Helvetica-Bold').fontSize(13);
    doc.text('TOTAL PAYABLE ON COLLECTION', 48, y);
    doc
      .fillColor('#D71920')
      .fontSize(15)
      .text(`INR ${Number(order.total_amount || 0).toFixed(2)}`, 380, y - 1, {
        width: 167,
        align: 'right',
      });

    y += 38;
    doc
      .fillColor('#5C554E')
      .font('Helvetica')
      .fontSize(9)
      .text(
        'Please present this Order ID at the VIT-AP Main Gate counter. Payment is collected via UPI or Cash at handover.',
        48,
        y,
        { width: doc.page.width - 96 }
      );

    doc.end();
  });
}
