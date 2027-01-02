import helmet from "helmet";
import env from "../config/env";

// Só o próprio site pode fornecer código, estilos e fontes, e ninguém pode exibi-lo em um iframe.
export default helmet({
    contentSecurityPolicy: {
        useDefaults: false,
        directives: {
            defaultSrc: ["'self'"],
            imgSrc: ["'self'", "data:"],
            // O Vite embute no CSS os arquivos de fonte muito pequenos.
            fontSrc: ["'self'", "data:"],
            objectSrc: ["'none'"],
            baseUri: ["'none'"],
            formAction: ["'self'"],
            frameAncestors: ["'none'"],
            ...(env.WEB_URL.startsWith("https:") && { upgradeInsecureRequests: [] }),
        },
    },
    xFrameOptions: { action: "deny" },
    // Vale só para este endereço: outros subdomínios podem não ter HTTPS.
    strictTransportSecurity: { includeSubDomains: false },
});
