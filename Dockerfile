FROM node:24-slim AS web
WORKDIR /app/web
COPY web/package*.json ./
RUN npm ci
COPY web ./
RUN npm run build

FROM node:24-slim AS api
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY prisma ./prisma
COPY prisma.config.ts tsconfig*.json ./
COPY src ./src
# Gerar o client não acessa o banco, mas a configuração exige a variável.
RUN DATABASE_URL=postgresql://build npx prisma generate && npm run build

FROM node:24-slim
# O Prisma usa o OpenSSL para aplicar as migrations.
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY prisma ./prisma
COPY prisma.config.ts ./
COPY --from=api /app/dist ./dist
COPY --from=web /app/web/dist ./web/dist
USER node
EXPOSE 3000
# exec deixa o Node receber o aviso de encerramento da hospedagem.
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && exec node dist/index.js"]
