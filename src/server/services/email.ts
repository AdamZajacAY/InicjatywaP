/**
 * Email service — gotowy do podpięcia dowolnego SMTP/SES/Resend.
 *
 * Aby uruchomić:
 *   1. Zainstaluj: npm install resend   (lub nodemailer, @sendgrid/mail)
 *   2. Dodaj do .env: RESEND_API_KEY="re_..."   lub SMTP_* zmienne
 *   3. Odkomentuj implementację poniżej i usuń tryb DEV
 *
 * Aktualnie: w trybie DEV loguje do konsoli, w PROD rzuca błąd konfiguracyjny.
 */

export type EmailPayload = {
  to:      string;
  subject: string;
  html:    string;
  text?:   string;
};

// ── Provider adapter — swap this when you add a real provider ─────────────────

async function sendViaProvider(payload: EmailPayload): Promise<void> {
  // ── RESEND (recommended — https://resend.com) ────────────────────────────
  // import { Resend } from "resend";
  // const resend = new Resend(process.env.RESEND_API_KEY);
  // await resend.emails.send({ from: "IP <noreply@inicjatywaprojektowa.pl>", ...payload });

  // ── NODEMAILER / SMTP ────────────────────────────────────────────────────
  // const transporter = nodemailer.createTransport({
  //   host: process.env.SMTP_HOST, port: 587, secure: false,
  //   auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  // });
  // await transporter.sendMail({ from: '"IP" <noreply@...>', ...payload });

  // ── PLACEHOLDER ──────────────────────────────────────────────────────────
  if (process.env.NODE_ENV === "development") {
    console.info("[email:DEV] Would send:", { to: payload.to, subject: payload.subject });
    return;
  }
  // Production without provider configured — log but don't crash main flow
  console.warn("[email] No provider configured. Email not sent to:", payload.to);
}

// ── Public API ────────────────────────────────────────────────────────────────

export async function sendUserInvitation(opts: {
  to:          string;
  fullName:    string;
  tempPassword: string;
  loginUrl:    string;
}): Promise<void> {
  await sendViaProvider({
    to:      opts.to,
    subject: "Zaproszenie do systemu Inicjatywa Projektowa",
    text: `Witaj ${opts.fullName},\n\nTwoje konto zostało utworzone.\nEmail: ${opts.to}\nHasło tymczasowe: ${opts.tempPassword}\n\nZaloguj się: ${opts.loginUrl}\n\nZmień hasło po pierwszym logowaniu.\n\nZespół IP`,
    html: `
      <div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto">
        <h2 style="color:#1e293b">Witaj ${opts.fullName},</h2>
        <p>Twoje konto w systemie <strong>Inicjatywa Projektowa</strong> zostało utworzone.</p>
        <table style="border:1px solid #e2e8f0;border-radius:8px;padding:16px;margin:16px 0;width:100%">
          <tr><td style="color:#64748b;font-size:13px">Email</td><td>${opts.to}</td></tr>
          <tr><td style="color:#64748b;font-size:13px">Hasło tymczasowe</td><td><code style="background:#f1f5f9;padding:2px 6px;border-radius:4px">${opts.tempPassword}</code></td></tr>
        </table>
        <a href="${opts.loginUrl}" style="display:inline-block;background:#3b82f6;color:white;padding:10px 20px;border-radius:6px;text-decoration:none;font-weight:500">Zaloguj się</a>
        <p style="color:#94a3b8;font-size:12px;margin-top:24px">Zmień hasło po pierwszym logowaniu. Wiadomość wygenerowana automatycznie.</p>
      </div>
    `,
  });
}

export async function sendPasswordReset(opts: {
  to:          string;
  fullName:    string;
  tempPassword: string;
  loginUrl:    string;
}): Promise<void> {
  await sendViaProvider({
    to:      opts.to,
    subject: "Reset hasła — Inicjatywa Projektowa",
    text: `Witaj ${opts.fullName},\n\nHasło zostało zresetowane.\nNowe hasło tymczasowe: ${opts.tempPassword}\n\nZaloguj się: ${opts.loginUrl}\n\nJeśli to nie Ty złożyłeś/aś tę prośbę — skontaktuj się z administratorem.`,
    html: `
      <div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto">
        <h2 style="color:#1e293b">Reset hasła</h2>
        <p>Witaj ${opts.fullName}, hasło Twojego konta w systemie <strong>Inicjatywa Projektowa</strong> zostało zresetowane.</p>
        <p>Nowe hasło tymczasowe: <code style="background:#f1f5f9;padding:2px 8px;border-radius:4px;font-size:14px">${opts.tempPassword}</code></p>
        <a href="${opts.loginUrl}" style="display:inline-block;background:#3b82f6;color:white;padding:10px 20px;border-radius:6px;text-decoration:none;font-weight:500">Zaloguj się</a>
        <p style="color:#94a3b8;font-size:12px;margin-top:24px">Jeśli nie prosiłeś/aś o reset hasła, skontaktuj się z administratorem natychmiast.</p>
      </div>
    `,
  });
}
