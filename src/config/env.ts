import "dotenv/config";

interface Env {
    JWT_SECRET: string;
    DATABASE_URL: string;
    PORT: number;
    DOCS_PORT: number;
    NODE_ENV: string;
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

const env: Env = {
    JWT_SECRET: getEnvVar("JWT_SECRET"),
    DATABASE_URL: getEnvVar("DATABASE_URL"),
    PORT: Number(process.env.PORT) || 3000,
    DOCS_PORT: Number(process.env.DOCS_PORT) || 3001,
    NODE_ENV: process.env.NODE_ENV ?? "development",
    AGENT_MODEL: process.env.AGENT_MODEL || "claude-opus-5-6",
    WEB_URL: process.env.WEB_URL || "http://localhost:5173",
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID ?? "",
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET ?? "",
};

export default env;
