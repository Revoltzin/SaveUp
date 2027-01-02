import rateLimit from "express-rate-limit";

export default rateLimit({
    windowMs: 900000, // 15 min
    // Cada tela do site faz algumas chamadas, e pessoas na mesma rede dividem o IP.
    limit: 600,
});
