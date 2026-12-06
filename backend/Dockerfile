# ---------------------------------------------------------------------------
# Backend (NestJS + Prisma) production image
# Build context: ./backend
# ---------------------------------------------------------------------------
FROM node:20-bookworm-slim AS deps
WORKDIR /app

# openssl is required by Prisma; build tools are a safety net for native deps
# (bcrypt). They only exist in this stage and are not copied to runtime.
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

ENV NPM_CONFIG_UPDATE_NOTIFIER=false \
    NPM_CONFIG_FUND=false

COPY package.json ./
COPY prisma ./prisma

# Install from package.json (lockfile may live at the monorepo root).
RUN npm install --no-audit --no-fund
RUN npx prisma generate

# ---------------------------------------------------------------------------
FROM node:20-bookworm-slim AS build
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

RUN npm run build

# ---------------------------------------------------------------------------
FROM node:20-bookworm-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma
COPY package.json ./

EXPOSE 4000

# Apply pending migrations, then start the API. `migrate deploy` is idempotent.
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]
