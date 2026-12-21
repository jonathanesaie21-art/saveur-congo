import nodemailer from "nodemailer";

export type MailResult = { sent: true } | { sent: false; reason: "no_smtp" };

/**
 * Envoi de courrier par SMTP (nodemailer).
 * Sans SMTP_HOST (développement), rien n'est envoyé : le contenu s'affiche dans le terminal.
 * Variables : SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, MAIL_FROM.
 */
export async function sendMail(message: {
  to: string;
  subject: string;
  text: string;
}): Promise<MailResult> {
  const host = process.env.SMTP_HOST;
  if (!host) {
    console.info(
      `\n[courrier — mode développement, SMTP non configuré]\nÀ : ${message.to}\nObjet : ${message.subject}\n${message.text}\n`,
    );
    return { sent: false, reason: "no_smtp" };
  }
  const port = Number(process.env.SMTP_PORT ?? 587);
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
      : undefined,
  });
  await transporter.sendMail({
    from: process.env.MAIL_FROM ?? process.env.SMTP_USER,
    to: message.to,
    subject: message.subject,
    text: message.text,
  });
  return { sent: true };
}

/** Adresse publique du site, pour les liens envoyés par courrier. */
export const appUrl = () =>
  (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
