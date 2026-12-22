import nodemailer from 'nodemailer';
import { generateReceiptPdf } from './receiptPdfService.js';

const escapeHtml = (val) =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatRs = (amount) =>
  `₹${Number(amount || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

const getTransporter = () => {
  const pass = process.env.SMTP_PASS || process.env.RESEND_API_KEY;
  if (!pass) return null;

  const port = Number(process.env.SMTP_PORT || 465);
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.resend.com',
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER || 'resend',
      pass,
    },
  });
};

const buildReceiptHtml = (order) => {
  const siteUrl = process.env.FRONTEND_URL || 'https://travelmed.org';
  const supportEmail = process.env.SELLER_EMAIL || 'sales@travelmed.org';
  const supportPhone = process.env.SELLER_PHONE || '+91 81484 93389';
  const trackUrl = `${siteUrl.replace(/\/$/, '')}/track-order`;

  const itemsHtml = (order.items ?? [])
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #E2E8F0;font-size:14px;color:#0F172A;font-weight:600;">
          ${escapeHtml(item.name)} <span style="color:#64748B;font-weight:400;">× ${Number(item.quantity)}</span>
        </td>
        <td style="padding:10px 0;border-bottom:1px solid #E2E8F0;font-size:14px;color:#0F172A;font-weight:600;text-align:right;white-space:nowrap;">
          ${formatRs(item.price * item.quantity)}
        </td>
      </tr>`
    )
    .join('');

  const consultHtml =
    Number(order.consultsAllowed) > 0
      ? `<div style="margin-top:20px;padding:14px 16px;background:#F0FDFA;border-left:4px solid #14B8A6;border-radius:8px;font-size:13px;color:#0F172A;">
           <strong>Included with your kit:</strong> ${Number(order.consultsAllowed)} free doctor teleconsultation${
             Number(order.consultsAllowed) === 1 ? '' : 's'
           }, signed doctor's Rx &amp; airport customs letter.
         </div>`
      : '';

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
          <tr>
            <td style="background:#0B4F8C;padding:28px 28px 24px;color:#FFFFFF;">
              <div style="display:inline-block;padding:4px 12px;border-radius:999px;background:#10B981;color:#FFFFFF;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;">
                Payment Confirmed
              </div>
              <h1 style="margin:14px 0 6px;font-size:22px;line-height:1.3;font-weight:800;color:#FFFFFF;">
                Thank you for your TravelMed order!
              </h1>
              <p style="margin:0;font-size:14px;color:#DBEAFE;">
                Your official invoice &amp; payment receipt PDF is attached to this email.
              </p>
            </td>
          </tr>

          <tr>
            <td style="padding:26px 28px;">
              <p style="margin:0 0 18px;font-size:15px;color:#334155;line-height:1.6;">
                Hi <strong>${escapeHtml(order.shippingFullName || 'Customer')}</strong>, we&apos;ve received your payment and are preparing your order for dispatch.
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:16px;">
                <tr>
                  <td style="padding:4px 0;font-size:13px;color:#64748B;">Order ID</td>
                  <td style="padding:4px 0;font-size:13px;color:#0F172A;font-weight:700;text-align:right;">${escapeHtml(order.orderId)}</td>
                </tr>
                <tr>
                  <td style="padding:4px 0;font-size:13px;color:#64748B;">Payment ID</td>
                  <td style="padding:4px 0;font-size:13px;color:#0F172A;text-align:right;">${escapeHtml(order.paymentId || 'Verified')}</td>
                </tr>
                <tr>
                  <td style="padding:4px 0;font-size:13px;color:#64748B;">Tracking Number</td>
                  <td style="padding:4px 0;font-size:13px;color:#0F172A;font-weight:600;text-align:right;">${escapeHtml(order.trackingNumber)}</td>
                </tr>
                <tr>
                  <td style="padding:4px 0;font-size:13px;color:#64748B;">Estimated Delivery</td>
                  <td style="padding:4px 0;font-size:13px;color:#0F172A;text-align:right;">${escapeHtml(order.estimatedDelivery)}</td>
                </tr>
              </table>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:20px;">
                ${itemsHtml}
                <tr>
                  <td style="padding:12px 0 0;font-size:15px;font-weight:800;color:#0B4F8C;">Total Paid</td>
                  <td style="padding:12px 0 0;font-size:16px;font-weight:800;color:#0B4F8C;text-align:right;">${formatRs(order.total)}</td>
                </tr>
              </table>

              ${consultHtml}

              <div style="margin-top:24px;text-align:center;">
                <a href="${escapeHtml(trackUrl)}" style="display:inline-block;padding:12px 24px;background:#0B4F8C;color:#FFFFFF;text-decoration:none;border-radius:10px;font-size:14px;font-weight:700;">
                  Track Your Order
                </a>
              </div>
            </td>
          </tr>

          <tr>
            <td style="background:#F8FAFC;padding:18px 28px;border-top:1px solid #E2E8F0;text-align:center;font-size:12px;color:#64748B;line-height:1.5;">
              Questions about your order? Reply to <a href="mailto:${escapeHtml(supportEmail)}" style="color:#0B4F8C;text-decoration:none;">${escapeHtml(supportEmail)}</a> or call ${escapeHtml(supportPhone)}.<br>
              TravelMed · <a href="${escapeHtml(siteUrl)}" style="color:#0B4F8C;text-decoration:none;">${escapeHtml(siteUrl)}</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
};

/**
 * Sends the order confirmation email with the attached PDF receipt to the buyer.
 * Never throws — logs warnings/errors so payment confirmation is never blocked.
 */
export const sendOrderReceiptEmail = async (order) => {
  if (!order?.shippingEmail) return false;

  const transporter = getTransporter();
  if (!transporter) {
    console.warn('Email credentials (SMTP_PASS / RESEND_API_KEY) not configured. Receipt email not sent.');
    return false;
  }

  try {
    const pdfBuffer = await generateReceiptPdf(order);
    const from = process.env.SMTP_FROM || 'TravelMed <sales@travelmed.org>';
    const replyTo = process.env.SELLER_EMAIL || 'sales@travelmed.org';

    await transporter.sendMail({
      from,
      replyTo,
      to: order.shippingEmail,
      subject: `Order Confirmed (${order.orderId}) — Your TravelMed Receipt`,
      text: [
        `Hi ${order.shippingFullName || 'Customer'},`,
        '',
        `Thank you for your TravelMed order (${order.orderId})!`,
        `Total Paid: ${formatRs(order.total)}`,
        `Payment ID: ${order.paymentId || 'Verified'}`,
        `Tracking Number: ${order.trackingNumber}`,
        `Estimated Delivery: ${order.estimatedDelivery}`,
        '',
        'Your official invoice & payment receipt PDF is attached to this email.',
        `Questions? Contact ${replyTo}`,
      ].join('\n'),
      html: buildReceiptHtml(order),
      attachments: [
        {
          filename: `TravelMed-Receipt-${order.orderId}.pdf`,
          content: pdfBuffer,
          contentType: 'application/pdf',
        },
      ],
    });

    return true;
  } catch (error) {
    console.error('Failed to send order receipt email:', error);
    return false;
  }
};
