import path from "node:path";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { errorHandler } from "./middlewares/errorHandler";
import routes from "./routes/routes";
import rateLimiterGlobal from "./middlewares/rateLimiterGlobal";
import securityHeaders from "./middlewares/securityHeaders";
import { serveWeb } from "./middlewares/serveWeb";
import env from "./config/env";

const app = express();
const isProduction = env.NODE_ENV === "production";

// Quantos proxies da hospedagem ficam na frente da API. Sem isso, o limite de requisições
// enxergaria todo mundo como um único IP; com um número alto demais, o IP poderia ser forjado.
app.set("trust proxy", env.TRUST_PROXY);

app.use(securityHeaders);

// Antes do limite de requisições: a hospedagem consulta esta rota o tempo todo.
app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
});

// Em produção, o site e a API têm o mesmo endereço; o CORS só serve ao Swagger.
if (!isProduction)
    app.use(cors({ origin: `http://localhost:${env.DOCS_PORT}`, credentials: true }));

const api = express.Router();
api.use(rateLimiterGlobal, express.json(), cookieParser(), routes);

app.use("/api", api);
if (isProduction) {
    app.use(serveWeb(path.join(__dirname, "../web/dist")));
} else {
    // O Vite, o Swagger e os testes chamam a API sem o prefixo.
    app.use(api);
}

app.use(errorHandler);

export default app;
