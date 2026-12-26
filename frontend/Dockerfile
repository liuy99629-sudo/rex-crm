# syntax=docker/dockerfile:1

# ---- Stage 1: build the React app ----------------------------------------------
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- Stage 2: static files served by unprivileged nginx on :8080 ---------------
FROM nginxinc/nginx-unprivileged:1.27-alpine
# /api is proxied to the Laravel API and /api/ai to the AI service. Substituted at container start.
ENV API_UPSTREAM=api:8080
ENV AI_UPSTREAM=ai:8000
# Makes the image's entrypoint set NGINX_LOCAL_RESOLVERS from /etc/resolv.conf.
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
