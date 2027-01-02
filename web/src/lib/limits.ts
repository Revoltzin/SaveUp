// Mesmos limites de src/schemas/common.ts, na API.
export const MAX_GOAL_NAME = 80;
export const MAX_DESCRIPTION = 120;

// Mesmos limites de src/schemas/auth.schema.ts, na API.
export const MIN_NAME = 2;
export const MAX_NAME = 100;
export const MAX_EMAIL = 254;
export const MIN_PASSWORD = 8;
/** Em bytes, não em caracteres: acentos e emojis ocupam mais de um. */
export const MAX_PASSWORD_BYTES = 72;
