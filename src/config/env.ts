import "dotenv/config";

interface Env {
    JWT_SECRET: string;
    DATABASE_URL: string;
    PORT: number;
    DOCS_PORT: number;
    NODE_ENV: string;
    TRUST_PROXY: number;
    AGENT_MODEL: string;
    WEB_URL: string;
    GOOGLE_CLIENT_ID: string;
    GOOGLE_CLIENT_SECRET: string;
}

function getEnvVar(key: string): string {
    const value = process.env[key];

    if (!value) {
        console.error(`[env] Environment variable required missing: ${key}`);
        process.exit(1);
    }

    return value;
}

const isProduction = process.env.NODE_ENV === "production";

const env: Env = {
    JWT_SECRET: getEnvVar("JWT_SECRET"),
    DATABASE_URL: getEnvVar("DATABASE_URL"),
    PORT: Number(process.env.PORT) || 3000,
    DOCS_PORT: Number(process.env.DOCS_PORT) || 3001,
    NODE_ENV: process.env.NODE_ENV ?? "development",
    TRUST_PROXY: Number(process.env.TRUST_PROXY) || 0,
    AGENT_MODEL: process.env.AGENT_MODEL || "claude-opus-5-6",
    // Sem barra no fim: os caminhos são somados a este endereço.
    WEB_URL: (isProduction
        ? getEnvVar("WEB_URL")
        : process.env.WEB_URL || "http://localhost:5173"
    ).replace(/\/+$/, ""),
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID ?? "",
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET ?? "",
};

if (isProduction && env.JWT_SECRET.length < 32) {
    console.error("[env] JWT_SECRET must have at least 32 characters in production");
    process.exit(1);
}

export default env;
