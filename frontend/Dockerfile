# Multi-stage Docker build for TeamHub Frontend (Vite React -> Nginx SPA + API/WebSocket proxy)
FROM node:24-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
COPY src/theme ./src/theme
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
