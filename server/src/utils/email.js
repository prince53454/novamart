import nodemailer from 'nodemailer';

let transporter = null;

/** Initialize once. Uses Ethereal for dev if no real SMTP is configured. */
export async function init() {
  if (transporter) return;
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (host && user && pass) {
    transporter = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } });
  } else {
    // Ethereal generates a fake account for development testing
    const ethereal = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: { user: ethereal.user, pass: ethereal.pass },
    });
  }
}

export { transporter };

/** Render a template by name with data */
const templates = {
  order: (order) => ({
    subject: `Order ${order.orderNumber || order._id} confirmed`,
    text: `Hello,\n\nYour order ${order.orderNumber || order._id} for ₹${order.total.toFixed(2)} is confirmed.\nView it: ${order.clientURL || 'https://novamart.example'}\n\nThank you for shopping with NOVAMART!`,
    html: `<p>Hello,</p><p>Your order <strong>${order.orderNumber || order._id}</strong> for ₹${order.total.toFixed(2)} is confirmed.</p><p><a href="${order.clientURL || 'https://novamart.example'}">View order</a></p><p>Thank you for shopping with NOVAMART!</p>`,
  }),
  verify: (name, link) => ({
    subject: 'Verify your email',
    text: `Hello ${name},\n\nPlease verify your email address by clicking the link below:\n${link}\n\nThank you!\nNOVAMART`,
    html: `<p>Hello ${name},</p><p>Please verify your email address by clicking the link below:</p><p><a href="${link}">Verify email</a></p><p>Thank you!</p>`,
  }),
  reset: (name, link) => ({
    subject: 'Password reset request',
    text: `Hello ${name},\n\nYou requested a password reset. Click the link below to reset your password:\n${link}\n\nIf you did not request this, please ignore this email.\nNOVAMART`,
    html: `<p>Hello ${name},</p><p>You requested a password reset. Click the link below to reset your password:</p><p><a href="${link}">Reset password</a></p><p>If you did not request this, please ignore this email.</p>`,
  }),
  shipping: (order) => ({
    subject: `Order ${order.orderNumber} – Shipping update`,
    text: `Your order ${order.orderNumber} is now shipping. Estimated delivery: ${order.eta || 'soon'}.`,
    html: `<p>Your order <strong>${order.orderNumber}</strong> is now shipping.</p><p>Estimated delivery: <strong>${order.eta || 'soon'}</strong>.</p>`,
  }),
  password_changed: () => ({
    subject: 'Password changed',
    text: 'Your password has been successfully changed.\nIf you did not make this change, please contact support.',
    html: '<p>Your password has been successfully changed.</p><p>If you did not make this change, please <a href="mailto:support@novamart.example">contact support</a>.</p>',
  }),
  referral: (name, points, link) => ({
    subject: `You earned ${points} points`,
    text: `Hello ${name},\n\nA friend used your referral code. You earned ${points} points.\n${link}`,
    html: `<p>Hello ${name},</p><p>A friend used your referral code. You earned <strong>${points}</strong> points.</p><p><a href="${link}">View your rewards</a></p>`,
  }),
  reward_earned: (name, points, link) => ({
    subject: `${points} points earned`,
    text: `Hello ${name},\n\nYou earned ${points} points. Your new balance is on the rewards page.\n${link}`,
    html: `<p>Hello ${name},</p><p>You earned <strong>${points}</strong> points.</p><p>Your new balance is on the <a href="${link}">rewards page</a>.</p>`,
  }),
  coupon: (name, code, discount, link) => ({
    subject: `Coupon ${code} – ₹${discount} off`,
    text: `Hello ${name},\n\nCoupon ${code} gives ₹${discount} off.\n${link}`,
    html: `<p>Hello ${name},</p><p>Coupon <strong>${code}</strong> gives ₹${discount} off.</p><p><a href="${link}">Use coupon</a></p>`,
  }),
  security: (name, type, link) => {
    const titles = { password: 'Password changed', email: 'Email updated', login: 'New login detected' };
    return {
      subject: titles[type] || 'Account alert',
      text: `${type}: ${link ? 'Review activity: ' + link : 'Check your account.'}`,
      html: `<p>${type}: ${link ? `<a href="${link}">Review activity</a>` : 'Check your account.'}</p>`,
    };
  },
};

/** Send mail using the configured transporter */
export async function sendMail(mailOptions) {
  await init();
  const defaultFrom = 'NOVAMART <no-reply@novamart.example>';
  const info = await transporter.sendMail({
    from: mailOptions.from || defaultFrom,
    to: mailOptions.to,
    subject: mailOptions.subject,
    text: mailOptions.text,
    html: mailOptions.html,
  });
  return { delivered: info.accepted ? info.accepted[0] : null, response: info.response };
}

/** Export templates for use in routes */
export { templates };
