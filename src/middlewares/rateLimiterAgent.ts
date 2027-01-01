import rateLimit from "express-rate-limit";
import env from "../config/env";

// Cada mensagem custa dinheiro na API de IA, então o limite é por usuário, não por IP.
// Precisa vir depois de authJwt.
export default rateLimit({
    windowMs: 900000, // 15 min
    limit: 20,
    keyGenerator: (req) => req.user?.sub ?? "anonymous",
    skip: () => env.NODE_ENV === "test",
});
