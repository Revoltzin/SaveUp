import express from "express";
import swaggerUi from "swagger-ui-express";
import swaggerSpec from "./config/swagger";

export const docsApp = express();

docsApp.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
