# syntax=docker/dockerfile:1
#
# build-arg: NODE_VERSION, WATCH_SALT, DATABASE_URL, LISTEN_PORT
#
# WATCH_SALT and DATABASE_URL are required at build
# runtime secrets are injected via `podman run --env-file ...`.

ARG NODE_VERSION=22.22.3
FROM node:${NODE_VERSION}-alpine AS base
RUN apk add --no-cache openssl
RUN npm install -g npm@latest

################################################################################
# Install dependecies
FROM base AS deps
# RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

################################################################################
# Build
FROM base AS builder
WORKDIR /app
# Set ENV VARS for the builder
ARG WATCH_SALT
ARG DATABASE_URL
ENV WATCH_SALT=${WATCH_SALT}
ENV DATABASE_URL=${DATABASE_URL}
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN echo "$WATCH_SALT" | grep -qE '^[0-9a-f]{32,}$' || { echo 'ERROR: WATCH_SALT must be >=32 lowercase hex chars'; exit 1; }; \
    test -n "$DATABASE_URL" || { echo 'ERROR: DATABASE_URL build-arg is empty'; exit 1; }
# Separate steps + log dump so CI shows which one fails and why
RUN npx prisma generate || { echo '--- prisma generate failed ---'; cat /root/.npm/_logs/*-debug-0.log; exit 1; }
RUN npx next build || { echo '--- next build failed ---'; cat /root/.npm/_logs/*-debug-0.log 2>/dev/null; exit 1; }

################################################################################
# Run
FROM base AS runner
WORKDIR /app
ARG LISTEN_PORT=3000
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public

RUN mkdir .next
RUN chown nextjs:nodejs .next

COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE ${LISTEN_PORT}
ENV PORT=${LISTEN_PORT}
ENV HOSTNAME="0.0.0.0"
CMD ["node", "server.js"]