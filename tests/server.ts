import { createServer } from "node:http";
import app from "../src/app";

/**
 * Um servidor por arquivo de teste, aberto em 127.0.0.1 por setup.ts. Com `request(app)`, o
 * supertest abriria uma porta aleatória por requisição e, no macOS, ela pode coincidir com a de
 * outro programa (o VS Code, por exemplo), que responderia no lugar da API.
 */
export default createServer(app);
