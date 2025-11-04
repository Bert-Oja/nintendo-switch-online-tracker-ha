# Build stage
FROM node:25-alpine AS builder

WORKDIR /build

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Runtime stage
FROM node:25-alpine

WORKDIR /app

# Install iputils for ping support in container
RUN apk add --no-cache iputils

COPY package*.json ./
RUN npm ci --only=production

COPY --from=builder /build/dist ./dist

EXPOSE 3000

CMD ["node", "dist/index.js"]
