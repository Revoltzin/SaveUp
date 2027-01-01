import { config } from "dotenv";

// Sem override: uma DATABASE_URL definida no terminal tem preferência (útil em CI).
config({ path: ".env.test", quiet: true });

const url = process.env.DATABASE_URL;
const database = url ? new URL(url).pathname.slice(1) : "";

// Os testes apagam todas as tabelas. Sem esta trava, a falta do .env.test os faria usar o .env.
if (!database.endsWith("_test")) {
    throw new Error(
        `Testes cancelados: o banco "${database}" não termina em "_test". ` +
            "Copie .env.test.example para .env.test.",
    );
}
