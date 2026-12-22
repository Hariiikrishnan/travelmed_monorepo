import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOGO_PATH = path.resolve(__dirname, '../assets/logo.png');

const BRAND = {
  primary: '#0B4F8C',
  primaryDark: '#073663',
  secondary: '#14B8A6',
  emerald: '#059669',
  emeraldBg: '#ECFDF5',
  tealBg: '#F0FDFA',
  slateBg: '#F8FAFC',
  border: '#E2E8F0',
  heading: '#0F172A',
  body: '#334155',
  muted: '#64748B',
};

const getSellerConfig = () => ({
  name: process.env.SELLER_NAME || 'Travel Med',
  address1: process.env.SELLER_ADDRESS_LINE1 || '',
  address2: process.env.SELLER_ADDRESS_LINE2 || '',
  email: process.env.SELLER_EMAIL || 'sales@travelmed.org',
  phone: process.env.SELLER_PHONE || '+91 81484 93389',
  website: process.env.SELLER_WEBSITE || 'https://travelmed.org',
  gstin: process.env.SELLER_GSTIN || '',
});

const formatRs = (amount) => `Rs. ${Number(amount || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

const formatDate = (dateVal) => {
  const d = dateVal ? new Date(dateVal) : new Date();
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

/**
 * Generates a responsive, print-ready Invoice & Payment Receipt PDF buffer for a paid order.
 * Automatically wraps long text and paginates multi-item orders without clipping.
 */
export const generateReceiptPdf = (order) =>
  new Promise((resolve, reject) => {
    const seller = getSellerConfig();
    const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: true });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width;
    const pageHeight = doc.page.height;
    const margin = 40;
    const contentWidth = pageWidth - margin * 2;
    const bottomLimit = pageHeight - 60;

    // ─── Header Banner ──────────────────────────────────────────────────────────
    const headerHeight = 90;
    doc.rect(0, 0, pageWidth, headerHeight).fill(BRAND.primary);

    let titleX = margin;
    if (fs.existsSync(LOGO_PATH)) {
      try {
        doc.roundedRect(margin, 17, 56, 56, 8).fill('#FFFFFF');
        doc.image(LOGO_PATH, margin + 4, 21, { fit: [48, 48], align: 'center', valign: 'center' });
        titleX = margin + 70;
      } catch {
        // Fallback to text-only header if logo cannot be decoded
      }
    }

    const invoiceTitle = seller.gstin ? 'TAX INVOICE & RECEIPT' : 'ORDER INVOICE & RECEIPT';
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(18).text(invoiceTitle, titleX, 24, {
      width: contentWidth - (titleX - margin) - 85,
    });
    doc.fillColor('#DBEAFE').font('Helvetica').fontSize(9.5).text(
      `${seller.name} · Official Payment Confirmation`,
      titleX,
      48,
      { width: contentWidth - (titleX - margin) - 85 }
    );

    // PAID status badge on the right
    const badgeW = 68;
    const badgeH = 24;
    const badgeX = pageWidth - margin - badgeW;
    doc.roundedRect(badgeX, 32, badgeW, badgeH, 12).fill(BRAND.emerald);
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(10).text('PAID', badgeX, 39, {
      width: badgeW,
      align: 'center',
    });

    let y = headerHeight + 22;

    // ─── Two-Column Seller & Customer Block (responsive height) ────────────────
    const colGap = 24;
    const colWidth = (contentWidth - colGap) / 2;
    const leftX = margin;
    const rightX = margin + colWidth + colGap;

    const sellerLines = [
      seller.name.toUpperCase(),
      seller.address1,
      seller.address2,
      `${seller.email} · ${seller.phone}`,
      seller.website,
      seller.gstin ? `GSTIN: ${seller.gstin}` : '',
    ].filter(Boolean);

    const addressParts = [
      order.shippingAddress,
      [order.shippingCity, order.shippingZipCode].filter(Boolean).join(' - '),
      order.shippingCountry,
    ].filter(Boolean);

    const customerLines = [
      order.shippingFullName || 'Valued Customer',
      ...addressParts,
      order.shippingPhone ? `Phone: ${order.shippingPhone}` : '',
      order.shippingEmail ? `Email: ${order.shippingEmail}` : '',
    ].filter(Boolean);

    doc.fillColor(BRAND.muted).font('Helvetica-Bold').fontSize(8.5).text('FROM', leftX, y);
    doc.fillColor(BRAND.muted).font('Helvetica-Bold').fontSize(8.5).text('BILLED & SHIPPED TO', rightX, y);
    y += 14;

    let leftY = y;
    sellerLines.forEach((line, idx) => {
      doc.font(idx === 0 ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(idx === 0 ? 10 : 9)
        .fillColor(idx === 0 ? BRAND.heading : BRAND.body);
      const h = doc.heightOfString(line, { width: colWidth });
      doc.text(line, leftX, leftY, { width: colWidth });
      leftY += h + 2.5;
    });

    let rightY = y;
    customerLines.forEach((line, idx) => {
      doc.font(idx === 0 ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(idx === 0 ? 10 : 9)
        .fillColor(idx === 0 ? BRAND.heading : BRAND.body);
      const h = doc.heightOfString(line, { width: colWidth });
      doc.text(line, rightX, rightY, { width: colWidth });
      rightY += h + 2.5;
    });

    y = Math.max(leftY, rightY) + 14;

    // ─── Order & Payment Metadata Card ──────────────────────────────────────────
    const metaLeft = [
      ['Invoice / Order Ref', order.orderId],
      ['Order Date', formatDate(order.createdAt)],
      ['Tracking Number', order.trackingNumber || 'Pending'],
    ];
    const metaRight = [
      ['Payment Mode', 'Razorpay (Online)'],
      ['Payment ID', order.paymentId || 'Verified'],
      ['Est. Delivery', order.estimatedDelivery || '3-5 business days'],
    ];

    const labelW = 96;
    const valW = colWidth - labelW - 14;
    let metaLeftH = 12;
    metaLeft.forEach(([, val]) => {
      doc.font('Helvetica').fontSize(9);
      metaLeftH += Math.max(14, doc.heightOfString(String(val), { width: valW }) + 4);
    });
    let metaRightH = 12;
    metaRight.forEach(([, val]) => {
      doc.font('Helvetica').fontSize(9);
      metaRightH += Math.max(14, doc.heightOfString(String(val), { width: valW }) + 4);
    });
    const metaBoxH = Math.max(metaLeftH, metaRightH) + 8;

    doc.roundedRect(margin, y, contentWidth, metaBoxH, 8).fillAndStroke(BRAND.slateBg, BRAND.border);

    let mY = y + 10;
    metaLeft.forEach(([label, val]) => {
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor(BRAND.muted).text(`${label}:`, leftX + 12, mY, { width: labelW });
      doc.font('Helvetica-Bold').fontSize(9).fillColor(BRAND.heading).text(String(val), leftX + 12 + labelW, mY, { width: valW });
      mY += Math.max(14, doc.heightOfString(String(val), { width: valW }) + 4);
    });

    mY = y + 10;
    metaRight.forEach(([label, val]) => {
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor(BRAND.muted).text(`${label}:`, rightX + 6, mY, { width: labelW });
      doc.font('Helvetica').fontSize(9).fillColor(BRAND.heading).text(String(val), rightX + 6 + labelW, mY, { width: valW });
      mY += Math.max(14, doc.heightOfString(String(val), { width: valW }) + 4);
    });

    y += metaBoxH + 18;

    // ─── Responsive Itemized Table ──────────────────────────────────────────────
    const cols = {
      num: { x: margin, w: 28 },
      desc: { x: margin + 28, w: contentWidth - 28 - 40 - 85 - 90 },
      qty: { x: margin + contentWidth - 40 - 85 - 90, w: 40 },
      unit: { x: margin + contentWidth - 85 - 90, w: 85 },
      total: { x: margin + contentWidth - 90, w: 90 },
    };

    const drawTableHeader = (topY) => {
      doc.roundedRect(margin, topY, contentWidth, 26, 4).fill(BRAND.primary);
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(9);
      doc.text('#', cols.num.x + 8, topY + 8, { width: cols.num.w - 8 });
      doc.text('Item Description', cols.desc.x + 4, topY + 8, { width: cols.desc.w - 8 });
      doc.text('Qty', cols.qty.x, topY + 8, { width: cols.qty.w, align: 'center' });
      doc.text('Unit Price', cols.unit.x, topY + 8, { width: cols.unit.w - 6, align: 'right' });
      doc.text('Total', cols.total.x, topY + 8, { width: cols.total.w - 10, align: 'right' });
      return topY + 28;
    };

    y = drawTableHeader(y);

    const items = order.items ?? [];
    items.forEach((item, index) => {
      const nameText = item.name || 'Travel Med Kit';
      const subText = item.description ? `\n${item.description}` : '';

      doc.font('Helvetica-Bold').fontSize(9.5);
      const nameH = doc.heightOfString(nameText, { width: cols.desc.w - 12 });
      doc.font('Helvetica').fontSize(8);
      const subH = subText ? doc.heightOfString(item.description, { width: cols.desc.w - 12 }) + 2 : 0;
      const rowH = Math.max(28, nameH + subH + 14);

      if (y + rowH > bottomLimit) {
        doc.addPage();
        y = drawTableHeader(margin);
      }

      if (index % 2 === 1) {
        doc.rect(margin, y, contentWidth, rowH).fill(BRAND.slateBg);
      }

      const textY = y + 7;
      doc.font('Helvetica').fontSize(9).fillColor(BRAND.muted).text(String(index + 1), cols.num.x + 8, textY, { width: cols.num.w - 8 });
      doc.font('Helvetica-Bold').fontSize(9.5).fillColor(BRAND.heading).text(nameText, cols.desc.x + 4, textY, { width: cols.desc.w - 12 });
      if (subText) {
        doc.font('Helvetica').fontSize(8).fillColor(BRAND.muted).text(item.description, cols.desc.x + 4, textY + nameH + 2, {
          width: cols.desc.w - 12,
        });
      }
      doc.font('Helvetica-Bold').fontSize(9.5).fillColor(BRAND.heading).text(String(item.quantity), cols.qty.x, textY, {
        width: cols.qty.w,
        align: 'center',
      });
      doc.font('Helvetica').fontSize(9.5).fillColor(BRAND.body).text(formatRs(item.price), cols.unit.x, textY, {
        width: cols.unit.w - 6,
        align: 'right',
      });
      doc.font('Helvetica-Bold').fontSize(9.5).fillColor(BRAND.heading).text(formatRs(item.price * item.quantity), cols.total.x, textY, {
        width: cols.total.w - 10,
        align: 'right',
      });

      doc.moveTo(margin, y + rowH).lineTo(margin + contentWidth, y + rowH).strokeColor(BRAND.border).lineWidth(0.75).stroke();
      y += rowH;
    });

    y += 16;

    // ─── Totals Breakdown ───────────────────────────────────────────────────────
    const neededTotalsHeight = 140;
    if (y + neededTotalsHeight > bottomLimit) {
      doc.addPage();
      y = margin;
    }

    const totalsX = margin + contentWidth - 230;
    const totalsW = 230;

    const drawTotalRow = (label, value, color = BRAND.body, bold = false) => {
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9.5).fillColor(color);
      doc.text(label, totalsX, y, { width: 120 });
      doc.text(value, totalsX + 120, y, { width: totalsW - 120, align: 'right' });
      y += 18;
    };

    drawTotalRow('Subtotal', formatRs(order.subtotal));
    if (Number(order.discount) > 0) {
      const promoLabel = order.couponCode ? `Discount (${order.couponCode})` : 'Promo Discount';
      drawTotalRow(promoLabel, `-${formatRs(order.discount)}`, BRAND.emerald);
    }
    const shippingText = Number(order.shippingCost) === 0 ? 'FREE' : formatRs(order.shippingCost);
    drawTotalRow('Express Shipping', shippingText, Number(order.shippingCost) === 0 ? BRAND.emerald : BRAND.body);

    y += 2;
    doc.roundedRect(totalsX - 8, y, totalsW + 16, 30, 6).fill(BRAND.primary);
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(11).text('TOTAL PAID', totalsX, y + 9, { width: 110 });
    doc.text(formatRs(order.total), totalsX + 110, y + 9, { width: totalsW - 110, align: 'right' });
    y += 46;

    // ─── Included Teleconsultations Callout ─────────────────────────────────────
    if (Number(order.consultsAllowed) > 0) {
      const consultText = `Includes ${order.consultsAllowed} free doctor teleconsultation${order.consultsAllowed === 1 ? '' : 's'}, signed doctor's Rx & airport customs letter.`;
      doc.font('Helvetica').fontSize(9);
      const calloutH = Math.max(36, doc.heightOfString(consultText, { width: contentWidth - 28 }) + 18);
      if (y + calloutH > bottomLimit) {
        doc.addPage();
        y = margin;
      }
      doc.roundedRect(margin, y, contentWidth, calloutH, 6).fill(BRAND.tealBg);
      doc.rect(margin, y, 4, calloutH).fill(BRAND.secondary);
      doc.fillColor(BRAND.primaryDark).font('Helvetica-Bold').fontSize(9).text('Included With Your Kit:', margin + 14, y + 8);
      doc.fillColor(BRAND.body).font('Helvetica').fontSize(9).text(consultText, margin + 14, y + 20, { width: contentWidth - 28 });
      y += calloutH + 16;
    }

    // ─── Trust Footer on Last Page ──────────────────────────────────────────────
    const footerY = Math.max(y + 10, pageHeight - 82);
    doc.moveTo(margin, footerY).lineTo(margin + contentWidth, footerY).strokeColor(BRAND.border).lineWidth(0.75).stroke();
    doc.fillColor(BRAND.muted).font('Helvetica').fontSize(8).text(
      `Need help? Contact ${seller.email} or ${seller.phone} · ${seller.website}`,
      margin,
      footerY + 10,
      { width: contentWidth, align: 'center', lineBreak: false }
    );
    doc.font('Helvetica-Oblique').fontSize(7.5).text(
      'This is a computer-generated invoice and payment receipt. No physical signature is required.',
      margin,
      footerY + 23,
      { width: contentWidth, align: 'center', lineBreak: false }
    );

    doc.end();
  });
