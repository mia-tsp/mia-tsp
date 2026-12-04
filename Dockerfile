FROM node:22-alpine AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# A URL is required while bundling server modules; no connection is made at build time.
ENV DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
RUN addgroup -S mia && adduser -S mia -G mia
COPY --from=builder --chown=mia:mia /app/.next/standalone ./
COPY --from=builder --chown=mia:mia /app/.next/static ./.next/static
COPY --from=builder --chown=mia:mia /app/public ./public
USER mia
EXPOSE 3000
CMD ["node", "server.js"]
