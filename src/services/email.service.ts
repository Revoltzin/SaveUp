import { createTransport } from "nodemailer";
import env from "../config/env";

interface Email {
    to: string;
    subject: string;
    text: string;
    headers?: Record<string, string>;
}

const isConfigured = Boolean(env.SMTP_HOST);

// Sem servidor configurado (só fora de produção), a mensagem é montada, mas não sai daqui.
export const transport = isConfigured
    ? createTransport({
          host: env.SMTP_HOST,
          port: env.SMTP_PORT,
          secure: env.SMTP_PORT === 465,
          requireTLS: env.SMTP_PORT !== 465,
          auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
          connectionTimeout: 10_000,
      })
    : createTransport({ jsonTransport: true });

/** Espera o envio e repassa a falha. */
export async function deliverEmail({ to, subject, text, headers = {} }: Email): Promise<void> {
    if (!isConfigured && env.NODE_ENV === "development") {
        console.log(
            `\n[email] SMTP_HOST vazio, nada foi enviado.\nPara: ${to}\n${subject}\n\n${text}\n`,
        );
    }
    await transport.sendMail({
        from: { name: "SaveUp", address: env.EMAIL_FROM },
        to,
        subject,
        text,
        headers,
    });
}

/**
 * Envia sem fazer quem chamou esperar: a demora ou a falha do envio revelaria se a mensagem
 * existiu e, com isso, quem tem conta.
 */
export function sendEmail(email: Email): void {
    deliverEmail(email).catch((cause: unknown) => {
        // Só o código: a mensagem do erro pode trazer o endereço da pessoa.
        const code = cause instanceof Error && "code" in cause ? cause.code : "unknown error";
        console.error("[email] send failed:", code);
    });
}
