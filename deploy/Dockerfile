# syntax=docker/dockerfile:1

FROM node:22-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./

RUN npm ci

COPY . .

RUN npm run build


FROM nginxinc/nginx-unprivileged:1.27-alpine

USER root

RUN mkdir -p /etc/nginx/templates \
    && chown -R nginx:nginx /etc/nginx/templates \
    && chmod 755 /etc/nginx/templates

COPY --chown=nginx:nginx --chmod=644 \
  deploy/nginx.conf.template \
  /etc/nginx/templates/default.conf.template

COPY --chown=nginx:nginx \
  --from=build /app/out /usr/share/nginx/html

USER nginx

ENV NGINX_PORT=8080

EXPOSE 8080
