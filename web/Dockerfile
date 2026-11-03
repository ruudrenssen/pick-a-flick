# Built from the repo root (see docker-compose.coolify.yml), because the app
# imports the UI labels from /locales, which it shares with the iOS app.
FROM node:22-alpine AS build
WORKDIR /repo
COPY locales ./locales
COPY web/package.json web/package-lock.json ./web/
RUN cd web && npm ci
COPY web ./web
RUN cd web && npm run build

FROM nginx:alpine
COPY web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/web/dist /usr/share/nginx/html
EXPOSE 80
