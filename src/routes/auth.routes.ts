import { Router } from "express";
import {
    changeForgottenPassword,
    confirm,
    forgotPassword,
    login,
    logout,
    register,
    resend,
} from "../controllers/auth.controller";
import { googleCallback, googleStart } from "../controllers/google.controller";
import rateLimiterAuth from "../middlewares/rateLimiterAuth";

const authRoutes = Router();

/**
 * @openapi
 * /auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Inicia um cadastro e envia um link de confirmação por e-mail
 *     description: A resposta é a mesma, exista ou não uma conta com o e-mail.
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, password]
 *             properties:
 *               name:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 100
 *               email:
 *                 type: string
 *                 format: email
 *                 maxLength: 254
 *               password:
 *                 type: string
 *                 minLength: 8
 *                 description: Até 72 bytes em UTF-8; senhas comuns ou vazadas são recusadas
 *     responses:
 *       202:
 *         description: Pedido recebido; os próximos passos vão por e-mail
 *       400:
 *         description: Erro de validação
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationError'
 */
authRoutes.post("/register", rateLimiterAuth, register);

/**
 * @openapi
 * /auth/confirm:
 *   post:
 *     tags: [Auth]
 *     summary: Confirma o e-mail, cria a conta e abre a sessão
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token, password]
 *             properties:
 *               token:
 *                 type: string
 *                 description: Parte do link depois de #
 *               password:
 *                 type: string
 *                 description: Senha escolhida no cadastro
 *     responses:
 *       204:
 *         description: Conta criada; a sessão vem no cookie saveup_session
 *       400:
 *         description: Link inválido, expirado ou já usado
 *       401:
 *         description: Senha diferente da escolhida no cadastro
 */
authRoutes.post("/confirm", rateLimiterAuth, confirm);

/**
 * @openapi
 * /auth/confirm/resend:
 *   post:
 *     tags: [Auth]
 *     summary: Envia um novo link de confirmação; o anterior deixa de valer
 *     description: A resposta é a mesma, exista ou não um cadastro pendente com estes dados.
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *     responses:
 *       202:
 *         description: Pedido recebido
 */
authRoutes.post("/confirm/resend", rateLimiterAuth, resend);

/**
 * @openapi
 * /auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Autentica e abre a sessão em um cookie httpOnly
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *     responses:
 *       204:
 *         description: Login bem-sucedido; a sessão vem no cookie saveup_session
 *       400:
 *         description: Erro de validação
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationError'
 *       401:
 *         description: Credenciais inválidas
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Senha correta, mas o e-mail ainda não foi confirmado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
authRoutes.post("/login", rateLimiterAuth, login);

/**
 * @openapi
 * /auth/password/forgot:
 *   post:
 *     tags: [Auth]
 *     summary: Envia um link para criar uma nova senha
 *     description: A resposta é a mesma, exista ou não uma conta com o e-mail.
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *     responses:
 *       202:
 *         description: Pedido recebido
 */
authRoutes.post("/password/forgot", rateLimiterAuth, forgotPassword);

/**
 * @openapi
 * /auth/password/reset:
 *   post:
 *     tags: [Auth]
 *     summary: Troca a senha pelo link do e-mail, encerra as outras sessões e abre uma nova
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token, password]
 *             properties:
 *               token:
 *                 type: string
 *                 description: Parte do link depois de #
 *               password:
 *                 type: string
 *                 minLength: 8
 *                 description: Mesmas regras do cadastro
 *     responses:
 *       204:
 *         description: Senha alterada; a sessão vem no cookie saveup_session
 *       400:
 *         description: Link inválido ou expirado, ou senha recusada (com o campo em errors)
 */
authRoutes.post("/password/reset", rateLimiterAuth, changeForgottenPassword);

/**
 * @openapi
 * /auth/logout:
 *   post:
 *     tags: [Auth]
 *     summary: Encerra a sessão do navegador (remove o cookie)
 *     security: []
 *     responses:
 *       204:
 *         description: Sessão encerrada
 */
authRoutes.post("/logout", logout);

/**
 * @openapi
 * /auth/google:
 *   get:
 *     tags: [Auth]
 *     summary: Inicia o login com Google (abrir no navegador)
 *     security: []
 *     responses:
 *       302:
 *         description: Redireciona para o Google
 */
authRoutes.get("/google", googleStart);
authRoutes.get("/google/callback", googleCallback);

export default authRoutes;
