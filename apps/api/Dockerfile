# Multi-stage build for the Shlanu API
FROM node:20-alpine AS builder

WORKDIR /app

# The schema is copied before the install so the `postinstall` hook
# (`prisma generate`) has something to generate from.
COPY package.json ./
COPY prisma ./prisma
RUN npm install --legacy-peer-deps

# Copy source code and build
COPY . .
RUN npm run build

# Production stage
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

# Install only production dependencies. `prisma` is a production dependency
# because the container applies pending migrations on boot.
COPY package.json ./
COPY prisma ./prisma
RUN npm install --omit=dev --legacy-peer-deps && npm cache clean --force

# Copy built application from builder
COPY --from=builder /app/dist ./dist
# The generated client (query engine binary included) is what the builder
# produced for this platform; reuse it instead of regenerating at runtime.
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma/client ./node_modules/@prisma/client

# Create non-root user for security
RUN addgroup -g 1001 -S nodejs
RUN adduser -S shlanu -u 1001
USER shlanu

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider "http://127.0.0.1:${PORT:-3001}/health" || exit 1

# Migrations run before the server listens: a fresh database (Supabase) has no
# tables yet, and the API would crash on its first query without them. When
# there is nothing to apply, `migrate deploy` is a no-op.
CMD ["sh", "-c", "npx prisma migrate deploy && exec node dist/main"]
