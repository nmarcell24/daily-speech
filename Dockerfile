FROM node:24-slim AS base
WORKDIR /app
COPY package.json package-lock.json ./

FROM base AS build
RUN npm ci --ignore-scripts
COPY vite.config.ts tsconfig.json ./
COPY src ./src
RUN npm run build

FROM base
ENV NODE_ENV=production
# better-sqlite3 ships ready-made binaries, but npm would still try to compile it.
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force \
  && node -e "new (require('better-sqlite3'))(':memory:')"
COPY src ./src
COPY --from=build /app/dist ./dist
EXPOSE 8080
# Fly mounts the volume as root. Hand it over, then drop root before starting the server.
CMD ["sh", "-c", "mkdir -p /data && chown node:node /data && exec setpriv --reuid=node --regid=node --init-groups node src/server/index.ts"]
