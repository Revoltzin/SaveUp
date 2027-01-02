import { createHmac, timingSafeEqual } from "node:crypto";
import env from "../config/env";
import AppError from "../errors/AppError";
import prisma from "../lib/prisma";
import { startOfDay, toIsoDate, todayInBrazil } from "../utils/date";
import { listBudgetsByUser } from "./budget.service";
import { deliverEmail } from "./email.service";
import { listReminders } from "./reminder.service";

const SEND_HOUR = "08:00:00-03:00"; // horário de Brasília
const DAY = 24 * 60 * 60 * 1000;
const CHECK_INTERVAL = 15 * 60 * 1000;
// Falhas em que nada chegou ao servidor de e-mail: vale tentar de novo.
const CONNECTION_ERRORS = ["ECONNECTION", "ETIMEDOUT", "EDNS", "ESOCKET"];

/** A segunda-feira de envio mais recente que já passou. */
export function lastSendTime(now = new Date()): Date {
    const today = startOfDay(todayInBrazil(now));
    const sinceMonday = (today.getUTCDay() + 6) % 7;
    const monday = toIsoDate(new Date(today.getTime() - sinceMonday * DAY));
    const sendTime = new Date(`${monday}T${SEND_HOUR}`);
    return sendTime <= now ? sendTime : new Date(sendTime.getTime() - 7 * DAY);
}

export function setWeeklySummary(userId: string, enabled: boolean) {
    return prisma.user.update({
        where: { id: userId },
        // Quem ativa no meio da semana recebe o primeiro na segunda seguinte.
        data: { weeklySummary: enabled, ...(enabled && { summaryCheckedAt: new Date() }) },
    });
}

function signature(userId: string) {
    // O prefixo impede que esta assinatura sirva para outra coisa.
    return createHmac("sha256", env.JWT_SECRET).update(`weekly-summary:${userId}`).digest();
}

/** Permite só cancelar o resumo. Não expira, porque e-mails antigos continuam na caixa. */
export function unsubscribeToken(userId: string) {
    return `${userId}.${signature(userId).toString("base64url")}`;
}

export async function unsubscribe(token: string) {
    const [userId = "", given = ""] = token.split(".");
    const expected = signature(userId);
    const actual = Buffer.from(given, "base64url");
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
        throw new AppError(400, "Invalid link");
    }
    await prisma.user.updateMany({ where: { id: userId }, data: { weeklySummary: false } });
}

async function sendSummary(user: { id: string; email: string }) {
    const budgets = await listBudgetsByUser(user.id);
    const reminders = await listReminders(
        user.id,
        budgets.map(({ categoryId, amount }) => ({ categoryId, amount: Number(amount) })),
    );
    if (reminders.length === 0) return;

    const token = unsubscribeToken(user.id);
    await deliverEmail({
        to: user.email,
        subject: "Seus lembretes da semana no SaveUp",
        text: `Seus lembretes desta semana:

${reminders.map((reminder) => `- ${reminder}`).join("\n")}

Veja os detalhes no SaveUp:
${env.WEB_URL}/inicio

Você recebe este resumo porque o ativou no SaveUp. Para cancelar:
${env.WEB_URL}/cancelar-resumo#${token}`,
        // Mostra o botão "Cancelar inscrição" do próprio Gmail, que exige HTTPS.
        ...(env.WEB_URL.startsWith("https:") && {
            headers: {
                "List-Unsubscribe": `<${env.WEB_URL}/api/summary/unsubscribe?token=${token}>`,
                "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
            },
        }),
    });
}

/** Envia o resumo a quem ainda não o recebeu nesta semana. */
export async function sendPendingSummaries(now = new Date()) {
    const isPending = {
        weeklySummary: true,
        OR: [{ summaryCheckedAt: null }, { summaryCheckedAt: { lt: lastSendTime(now) } }],
    };
    const users = await prisma.user.findMany({
        where: isPending,
        select: { id: true, email: true, summaryCheckedAt: true },
    });

    for (const user of users) {
        // Marca antes de enviar: um reinício ou outro servidor nunca repete o e-mail.
        const { count } = await prisma.user.updateMany({
            where: { id: user.id, ...isPending },
            data: { summaryCheckedAt: now },
        });
        if (!count) continue;

        try {
            await sendSummary(user);
        } catch (cause) {
            const code = cause instanceof Error && "code" in cause ? String(cause.code) : "unknown";
            console.error("[weekly-summary] failed:", code);
            if (CONNECTION_ERRORS.includes(code)) {
                // Sem internet, os próximos também falhariam: fica para a próxima verificação.
                await prisma.user.updateMany({
                    where: { id: user.id },
                    data: { summaryCheckedAt: user.summaryCheckedAt },
                });
                return;
            }
        }
    }
}

/** Verifica ao iniciar e a cada 15 minutos: se o servidor estava desligado, envia ao voltar. */
export function startWeeklySummaries() {
    let running = false;
    const check = async () => {
        if (running) return;
        running = true;
        try {
            await sendPendingSummaries();
        } catch (cause) {
            console.error("[weekly-summary]", cause instanceof Error ? cause.name : "unknown");
        } finally {
            running = false;
        }
    };
    void check();
    return setInterval(check, CHECK_INTERVAL);
}
