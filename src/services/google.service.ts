import { randomBytes } from "node:crypto";
import { CodeChallengeMethod, OAuth2Client } from "google-auth-library";
import env from "../config/env";

/** Valores de uso único que ligam a ida ao Google com a volta, no mesmo navegador. */
export interface GoogleFlow {
    state: string;
    nonce: string;
    codeVerifier: string;
}

export interface GoogleProfile {
    googleId: string;
    email: string;
    name: string;
}

export function isGoogleConfigured() {
    return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

function createClient() {
    return new OAuth2Client({
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        redirectUri: `${env.WEB_URL}/api/auth/google/callback`,
    });
}

export async function startGoogleFlow(): Promise<{ url: string; flow: GoogleFlow }> {
    const client = createClient();
    const { codeVerifier, codeChallenge } = await client.generateCodeVerifierAsync();
    if (!codeChallenge) throw new Error("PKCE challenge was not generated");

    const state = randomBytes(32).toString("base64url");
    const nonce = randomBytes(32).toString("base64url");
    const url = client.generateAuthUrl({
        scope: ["openid", "email", "profile"],
        prompt: "select_account",
        state,
        nonce,
        code_challenge: codeChallenge,
        code_challenge_method: CodeChallengeMethod.S256,
    });

    return { url, flow: { state, nonce, codeVerifier } };
}

export async function getGoogleProfile(code: string, flow: GoogleFlow): Promise<GoogleProfile> {
    const client = createClient();
    const { tokens } = await client.getToken({ code, codeVerifier: flow.codeVerifier });
    if (!tokens.id_token) throw new Error("Google did not return an id_token");

    const ticket = await client.verifyIdToken({
        idToken: tokens.id_token,
        audience: env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();

    if (!payload || payload.nonce !== flow.nonce) throw new Error("Invalid Google id_token");
    if (!payload.email || !payload.email_verified) throw new Error("Google email is not verified");

    return {
        googleId: payload.sub,
        email: payload.email,
        name: payload.name || payload.email.split("@")[0] || payload.email,
    };
}
