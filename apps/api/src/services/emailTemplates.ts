export interface RenderedEmailTemplate {
  subject: string;
  html: string;
  text: string;
  category: string;
}

export function escapeHtml(input: string): string {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatInr(paise: number): string {
  const rupees = Math.round(paise / 100);
  return `₹${rupees.toLocaleString('en-IN')}`;
}

interface LayoutOptions {
  preheader: string;
  heading: string;
  badge?: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
}

function renderEmailLayout(opts: LayoutOptions): string {
  const safeHeading = escapeHtml(opts.heading);
  const safePreheader = escapeHtml(opts.preheader);
  const badgeHtml = opts.badge
    ? `<div style="display:inline-block;margin-bottom:12px;padding:4px 12px;border-radius:999px;background-color:#D99B39;color:#123B2A;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;">${escapeHtml(opts.badge)}</div>`
    : '';

  const ctaHtml =
    opts.ctaLabel && opts.ctaUrl
      ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:24px 0 8px 0;">
          <tr>
            <td style="border-radius:10px;background-color:#123B2A;">
              <a href="${escapeHtml(opts.ctaUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 26px;font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:14px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:10px;">${escapeHtml(opts.ctaLabel)}</a>
            </td>
          </tr>
        </table>`
      : '';

  const footerNoteHtml = opts.footerNote
    ? `<p style="margin:0 0 10px 0;font-size:12px;line-height:1.5;color:#525A50;">${escapeHtml(opts.footerNote)}</p>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeHeading}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
</head>
<body style="margin:0;padding:0;background-color:#F5F6F2;font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#20251F;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${safePreheader}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F5F6F2;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#FFFFFF;border:1px solid #E5E8E1;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background-color:#123B2A;padding:28px 28px 24px 28px;">
              <div style="font-family:'Outfit','Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:22px;font-weight:700;color:#F8F2E8;letter-spacing:-0.01em;">
                Yatra Mitra
              </div>
              <div style="margin-top:4px;font-size:12px;color:#D99B39;font-weight:600;letter-spacing:0.03em;">
                Your Journey. Your Budget. Your Way.
              </div>
            </td>
          </tr>
          <tr>
            <td style="background-color:#F8F2E8;padding:22px 28px;border-bottom:1px solid #E5E8E1;">
              ${badgeHtml}
              <h1 style="margin:0;font-family:'Outfit','Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:22px;line-height:1.3;font-weight:700;color:#123B2A;">${safeHeading}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              ${opts.bodyHtml}
              ${ctaHtml}
            </td>
          </tr>
          <tr>
            <td style="background-color:#F5F6F2;padding:20px 28px;border-top:1px solid #E5E8E1;">
              ${footerNoteHtml}
              <p style="margin:0;font-size:12px;line-height:1.5;color:#5A6258;">
                Yatra Mitra Travel Platform · Currency: INR (₹) · Timezone: Asia/Kolkata<br />
                Need help? Visit your dashboard support center or reply to our support team.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function renderKeyValueRows(rows: Array<[string, string]>): string {
  const cells = rows
    .map(
      ([label, value]) => `<tr>
        <td style="padding:8px 0;font-size:13px;color:#5A6258;border-bottom:1px solid #E5E8E1;width:42%;vertical-align:top;">${escapeHtml(label)}</td>
        <td style="padding:8px 0;font-size:13px;font-weight:600;color:#20251F;border-bottom:1px solid #E5E8E1;text-align:right;vertical-align:top;">${escapeHtml(value)}</td>
      </tr>`
    )
    .join('');

  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:18px 0;background-color:#F8F2E8;border:1px solid #E5E8E1;border-radius:12px;padding:12px 16px;">
    ${cells}
  </table>`;
}

export function welcomeEmailTemplate(params: {
  fullName: string;
  dashboardUrl: string;
  plannerUrl: string;
}): RenderedEmailTemplate {
  const safeName = escapeHtml(params.fullName);
  const bodyHtml = `
    <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;">Namaste ${safeName},</p>
    <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#3A4238;">
      Welcome to <strong>Yatra Mitra</strong>! Your account is ready. You can now explore curated Indian destinations, compare flights, hotels, trains, buses, cabs, and holiday packages, or build a smart INR itinerary with our AI Trip Planner.
    </p>
    ${renderKeyValueRows([
      ['Account Holder', params.fullName],
      ['Primary Currency', 'INR (₹)'],
      ['AI Trip Planner', params.plannerUrl],
    ])}
    <p style="margin:0;font-size:14px;line-height:1.6;color:#3A4238;">
      Please check your inbox for a separate verification email to confirm your address.
    </p>
  `;

  return {
    subject: 'Welcome to Yatra Mitra — Your Journey Starts Here',
    category: 'welcome',
    html: renderEmailLayout({
      preheader: `Namaste ${params.fullName}, welcome to Yatra Mitra.`,
      heading: 'Welcome to Yatra Mitra',
      badge: 'Account Created',
      bodyHtml,
      ctaLabel: 'Open Your Dashboard',
      ctaUrl: params.dashboardUrl,
      footerNote: 'You received this email because you registered a Yatra Mitra account.',
    }),
    text: `Namaste ${params.fullName},\n\nWelcome to Yatra Mitra! Your account is ready.\nOpen your dashboard: ${params.dashboardUrl}\nPlan a smart INR trip: ${params.plannerUrl}\n\n— Yatra Mitra`,
  };
}

export function emailVerificationTemplate(params: {
  fullName: string;
  verifyUrl: string;
  expiresInHours?: number;
}): RenderedEmailTemplate {
  const hours = params.expiresInHours ?? 24;
  const safeName = escapeHtml(params.fullName);
  const bodyHtml = `
    <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;">Namaste ${safeName},</p>
    <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#3A4238;">
      Please verify your email address to secure your Yatra Mitra account and receive booking updates. This verification link expires in <strong>${hours} hours</strong>.
    </p>
    <p style="margin:14px 0 0 0;font-size:12px;line-height:1.5;color:#5A6258;">
      If the button does not work, copy and paste this link into your browser:<br />
      <span style="word-break:break-all;color:#123B2A;">${escapeHtml(params.verifyUrl)}</span>
    </p>
  `;

  return {
    subject: 'Verify your Yatra Mitra email address',
    category: 'email_verification',
    html: renderEmailLayout({
      preheader: 'Confirm your email address to activate all Yatra Mitra features.',
      heading: 'Verify Your Email Address',
      badge: 'Email Verification',
      bodyHtml,
      ctaLabel: 'Verify Email Address',
      ctaUrl: params.verifyUrl,
      footerNote: 'If you did not create a Yatra Mitra account, you can safely ignore this email.',
    }),
    text: `Namaste ${params.fullName},\n\nVerify your Yatra Mitra email address within ${hours} hours:\n${params.verifyUrl}\n\nIf you did not create an account, please ignore this email.`,
  };
}

export function passwordResetTemplate(params: {
  fullName: string;
  resetUrl: string;
  expiresInMinutes?: number;
}): RenderedEmailTemplate {
  const minutes = params.expiresInMinutes ?? 60;
  const safeName = escapeHtml(params.fullName);
  const bodyHtml = `
    <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;">Namaste ${safeName},</p>
    <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#3A4238;">
      We received a request to reset your Yatra Mitra account password. Click the button below within <strong>${minutes} minutes</strong> to set a new password.
    </p>
    <p style="margin:14px 0 0 0;font-size:12px;line-height:1.5;color:#5A6258;">
      For your security, resetting your password will sign you out of all active sessions. If you did not request this, no action is needed.
    </p>
  `;

  return {
    subject: 'Reset your Yatra Mitra password',
    category: 'password_reset',
    html: renderEmailLayout({
      preheader: 'Reset your Yatra Mitra password within 60 minutes.',
      heading: 'Password Reset Request',
      badge: 'Security',
      bodyHtml,
      ctaLabel: 'Reset Password',
      ctaUrl: params.resetUrl,
      footerNote: 'Never share your password reset link with anyone.',
    }),
    text: `Namaste ${params.fullName},\n\nReset your Yatra Mitra password within ${minutes} minutes:\n${params.resetUrl}\n\nIf you did not request a password reset, you can safely ignore this email.`,
  };
}

export function bookingConfirmationTemplate(params: {
  fullName: string;
  bookingReference: string;
  title: string;
  bookingType: string;
  origin?: string;
  destination?: string;
  travelDate: string;
  returnDate?: string;
  quantity: number;
  totalAmountPaise: number;
  isDemoInventory: boolean;
  bookingsUrl: string;
}): RenderedEmailTemplate {
  const route =
    params.origin && params.destination
      ? `${params.origin} → ${params.destination}`
      : params.destination || params.origin || 'As per itinerary';
  const rows: Array<[string, string]> = [
    ['Booking Reference', params.bookingReference],
    ['Category', params.bookingType.toUpperCase()],
    ['Itinerary', params.title],
    ['Route / Location', route],
    ['Travel Date', params.travelDate],
    ...(params.returnDate ? [['Return Date', params.returnDate] as [string, string]] : []),
    ['Travellers / Units', String(params.quantity)],
    ['Total Paid', formatInr(params.totalAmountPaise)],
    ['Inventory Mode', params.isDemoInventory ? 'DEMO Inventory (Test Reservation)' : 'Confirmed Partner Inventory'],
  ];

  const bodyHtml = `
    <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;">Namaste ${escapeHtml(params.fullName)},</p>
    <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#3A4238;">
      Your booking <strong>${escapeHtml(params.bookingReference)}</strong> is confirmed! Here is your travel summary:
    </p>
    ${renderKeyValueRows(rows)}
    <p style="margin:0;font-size:13px;line-height:1.6;color:#5A6258;">
      You can view full booking details and download your PDF invoice anytime from your Yatra Mitra dashboard.
    </p>
  `;

  return {
    subject: `Booking Confirmed · ${params.bookingReference} (${params.title})`,
    category: 'booking_confirmation',
    html: renderEmailLayout({
      preheader: `Booking ${params.bookingReference} confirmed for ${params.travelDate}.`,
      heading: 'Booking Confirmed',
      badge: params.isDemoInventory ? 'Demo Confirmed' : 'Confirmed',
      bodyHtml,
      ctaLabel: 'View Booking & Invoice',
      ctaUrl: params.bookingsUrl,
    }),
    text: `Namaste ${params.fullName},\n\nYour Yatra Mitra booking ${params.bookingReference} is confirmed.\nItem: ${params.title}\nRoute: ${route}\nTravel Date: ${params.travelDate}\nTotal Paid: ${formatInr(params.totalAmountPaise)}\nView details: ${params.bookingsUrl}`,
  };
}

export function paymentConfirmationTemplate(params: {
  fullName: string;
  bookingReference: string;
  title: string;
  amountPaise: number;
  provider: string;
  providerOrderId: string;
  providerPaymentId?: string;
  bookingsUrl: string;
}): RenderedEmailTemplate {
  const rows: Array<[string, string]> = [
    ['Booking Reference', params.bookingReference],
    ['Booking Item', params.title],
    ['Amount Captured', formatInr(params.amountPaise)],
    ['Payment Gateway', params.provider.toUpperCase()],
    ['Order ID', params.providerOrderId],
    ...(params.providerPaymentId ? [['Payment ID', params.providerPaymentId] as [string, string]] : []),
    ['Status', 'CAPTURED'],
  ];

  const bodyHtml = `
    <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;">Namaste ${escapeHtml(params.fullName)},</p>
    <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#3A4238;">
      We have received your payment of <strong>${escapeHtml(formatInr(params.amountPaise))}</strong> for booking <strong>${escapeHtml(params.bookingReference)}</strong>.
    </p>
    ${renderKeyValueRows(rows)}
  `;

  return {
    subject: `Payment Receipt · ${formatInr(params.amountPaise)} for ${params.bookingReference}`,
    category: 'payment_confirmation',
    html: renderEmailLayout({
      preheader: `Payment of ${formatInr(params.amountPaise)} received for ${params.bookingReference}.`,
      heading: 'Payment Receipt',
      badge: 'Payment Verified',
      bodyHtml,
      ctaLabel: 'View Payment History',
      ctaUrl: params.bookingsUrl,
    }),
    text: `Namaste ${params.fullName},\n\nPayment received: ${formatInr(params.amountPaise)}\nBooking Reference: ${params.bookingReference}\nOrder ID: ${params.providerOrderId}\nPayment ID: ${params.providerPaymentId || 'N/A'}\nView history: ${params.bookingsUrl}`,
  };
}

export function bookingCancellationTemplate(params: {
  fullName: string;
  bookingReference: string;
  title: string;
  travelDate: string;
  reason: string;
  refundInitiated: boolean;
  refundAmountPaise?: number;
  bookingsUrl: string;
}): RenderedEmailTemplate {
  const rows: Array<[string, string]> = [
    ['Booking Reference', params.bookingReference],
    ['Itinerary', params.title],
    ['Travel Date', params.travelDate],
    ['Reason', params.reason],
    ['Refund Status', params.refundInitiated ? `Initiated (${formatInr(params.refundAmountPaise ?? 0)})` : 'No payment captured'],
  ];

  const bodyHtml = `
    <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;">Namaste ${escapeHtml(params.fullName)},</p>
    <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#3A4238;">
      Your booking <strong>${escapeHtml(params.bookingReference)}</strong> has been cancelled as requested and reserved inventory has been released.
    </p>
    ${renderKeyValueRows(rows)}
  `;

  return {
    subject: `Booking Cancelled · ${params.bookingReference}`,
    category: 'booking_cancellation',
    html: renderEmailLayout({
      preheader: `Booking ${params.bookingReference} has been cancelled.`,
      heading: 'Booking Cancelled',
      badge: 'Cancelled',
      bodyHtml,
      ctaLabel: 'View My Bookings',
      ctaUrl: params.bookingsUrl,
    }),
    text: `Namaste ${params.fullName},\n\nYour booking ${params.bookingReference} (${params.title}) for ${params.travelDate} has been cancelled.\nReason: ${params.reason}\n${params.refundInitiated ? `Refund initiated: ${formatInr(params.refundAmountPaise ?? 0)}` : 'No payment was captured for this reservation.'}`,
  };
}

export function refundNotificationTemplate(params: {
  fullName: string;
  bookingReference: string;
  amountPaise: number;
  status: string;
  providerRefundId?: string;
  paymentsUrl: string;
}): RenderedEmailTemplate {
  const rows: Array<[string, string]> = [
    ['Booking Reference', params.bookingReference],
    ['Refund Amount', formatInr(params.amountPaise)],
    ['Refund Status', params.status.toUpperCase()],
    ...(params.providerRefundId ? [['Refund Reference', params.providerRefundId] as [string, string]] : []),
  ];

  const bodyHtml = `
    <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;">Namaste ${escapeHtml(params.fullName)},</p>
    <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#3A4238;">
      There is an update on your refund for booking <strong>${escapeHtml(params.bookingReference)}</strong>.
    </p>
    ${renderKeyValueRows(rows)}
  `;

  return {
    subject: `Refund ${params.status.toUpperCase()} · ${params.bookingReference}`,
    category: 'refund_notification',
    html: renderEmailLayout({
      preheader: `Refund update for booking ${params.bookingReference}: ${params.status}.`,
      heading: 'Refund Status Update',
      badge: `Refund ${params.status}`,
      bodyHtml,
      ctaLabel: 'View Refund Details',
      ctaUrl: params.paymentsUrl,
    }),
    text: `Namaste ${params.fullName},\n\nRefund update for booking ${params.bookingReference}:\nAmount: ${formatInr(params.amountPaise)}\nStatus: ${params.status.toUpperCase()}\n${params.providerRefundId ? `Reference: ${params.providerRefundId}\n` : ''}View details: ${params.paymentsUrl}`,
  };
}

export function supportTicketAckTemplate(params: {
  fullName: string;
  ticketNumber: string;
  subject: string;
  category: string;
  priority: string;
  supportUrl: string;
}): RenderedEmailTemplate {
  const rows: Array<[string, string]> = [
    ['Ticket Number', params.ticketNumber],
    ['Subject', params.subject],
    ['Category', params.category],
    ['Priority', params.priority.toUpperCase()],
    ['Status', 'OPEN'],
  ];

  const bodyHtml = `
    <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;">Namaste ${escapeHtml(params.fullName)},</p>
    <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#3A4238;">
      Thank you for contacting Yatra Mitra Support. We have received your request and assigned it ticket <strong>${escapeHtml(params.ticketNumber)}</strong>.
    </p>
    ${renderKeyValueRows(rows)}
  `;

  return {
    subject: `Support Ticket Received · ${params.ticketNumber}`,
    category: 'support_acknowledgement',
    html: renderEmailLayout({
      preheader: `We received your support request (${params.ticketNumber}).`,
      heading: 'Support Request Received',
      badge: params.ticketNumber,
      bodyHtml,
      ctaLabel: 'View Support Ticket',
      ctaUrl: params.supportUrl,
    }),
    text: `Namaste ${params.fullName},\n\nWe received your support request.\nTicket Number: ${params.ticketNumber}\nSubject: ${params.subject}\nCategory: ${params.category}\nPriority: ${params.priority}\nTrack status: ${params.supportUrl}`,
  };
}
