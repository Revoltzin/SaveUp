import { Router } from "express";
import { handle } from "../controllers/mcp.controller";
import { authJwt } from "../middlewares/authMiddleware";

const mcpRoutes = Router();

// Endpoint MCP (Streamable HTTP). O contrato é o do protocolo, por isso fica fora do Swagger.
mcpRoutes.all("/", authJwt, handle);

export default mcpRoutes;
