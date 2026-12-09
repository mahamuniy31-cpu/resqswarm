# ==============================================================================
# ResQSwarm — Single-Container Cloud Run Dockerfile
# Builds React frontend + Node/Express backend and serves both on $PORT (8080)
# ==============================================================================
FROM node:22-alpine AS builder
WORKDIR /app

# Install & build backend
COPY server/package*.json ./server/
RUN npm --prefix server ci
COPY server ./server
RUN npm --prefix server run build

# Install & build frontend
COPY client/package*.json ./client/
RUN npm --prefix client ci
COPY client ./client
RUN npm --prefix client run build

# Production runtime stage
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080

COPY server/package*.json ./server/
RUN npm --prefix server ci --omit=dev

COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/client/dist ./client/dist

EXPOSE 8080
CMD ["node", "server/dist/index.js"]
