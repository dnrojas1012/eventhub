// Envio de correos
const { SESv2Client, SendEmailCommand } = require('@aws-sdk/client-sesv2');
const env = require('../config/env');

const outbox = [];
let ses;

async function sendMail({ to, subject, html }) {
  if (env.isTest) {
    outbox.push({ to, subject, html });
    return;
  }
  if (env.MAIL_PROVIDER === 'console') {
    console.log(`\n[correo] Para: ${to}\n[correo] Asunto: ${subject}\n${html.replace(/<[^>]+>/g, ' ')}\n`);
    return;
  }
  ses ??= new SESv2Client({ region: env.AWS_REGION });
  await ses.send(new SendEmailCommand({
    FromEmailAddress: env.MAIL_FROM,
    Destination: { ToAddresses: [to] },
    Content: { Simple: { Subject: { Data: subject, Charset: 'UTF-8' }, Body: { Html: { Data: html, Charset: 'UTF-8' } } } },
  }));
}

const layout = (title, body) => `
  <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto">
    <h2 style="color:#1e3a8a">EventHub</h2><h3>${title}</h3>${body}
    <p style="color:#6b7280;font-size:12px">Si usted no solicitó esto, ignore este correo.</p>
  </div>`;
const button = (url, text) => `<p><a href="${url}" style="background:#1e3a8a;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none">${text}</a></p><p style="font-size:12px">O copie este enlace: ${url}</p>`;

module.exports = {
  outbox,
  sendMail,
  sendVerificationEmail: (user, token) => sendMail({
    to: user.email,
    subject: 'EventHub: verifique su correo',
    html: layout(`Hola, ${user.name}`, `<p>Confirme su correo para activar su cuenta. El enlace vence en 1 hora.</p>${button(`${env.FRONTEND_URL}/verify-email?token=${token}`, 'Verificar correo')}`),
  }),
  sendPasswordResetEmail: (user, token) => sendMail({
    to: user.email,
    subject: 'EventHub: restablecer contraseña',
    html: layout(`Hola, ${user.name}`, `<p>Recibimos una solicitud para cambiar su contraseña. El enlace vence en 1 hora y solo se puede usar una vez.</p>${button(`${env.FRONTEND_URL}/reset-password?token=${token}`, 'Cambiar contraseña')}`),
  }),
};