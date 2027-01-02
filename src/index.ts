import app from "./app";
import env from "./config/env";
import prisma from "./lib/prisma";
import { startWeeklySummaries } from "./services/weeklySummary.service";

const server = app.listen(env.PORT, () =>
    console.log(`Server Online on http://localhost:${env.PORT}`),
);

const summaries = startWeeklySummaries();

if (env.NODE_ENV !== "production") {
    void import("./docsServer.js").then(({ docsApp }) =>
        docsApp.listen(env.DOCS_PORT, () =>
            console.log(`Swagger docs on http://localhost:${env.DOCS_PORT}/docs`),
        ),
    );
}

// A hospedagem avisa antes de trocar de versão: termina o que está em andamento e sai.
function shutdown() {
    clearInterval(summaries);
    server.close(() => {
        void prisma.$disconnect().finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 10_000).unref();
}

process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
