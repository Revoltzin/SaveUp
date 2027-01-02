import express from "express";
import swaggerUi from "swagger-ui-express";
import swaggerSpec from "./config/swagger";

export const docsApp = express();

docsApp.disable("x-powered-by");

// withCredentials envia o cookie que /auth/login cria.
docsApp.use(
    "/docs",
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, { swaggerOptions: { withCredentials: true } }),
);
