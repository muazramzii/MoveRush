# syntax=docker/dockerfile:1

ARG NODE=node:22.24.0-alpine3.25@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400

FROM ${NODE} AS build
WORKDIR /web
RUN --mount=type=cache,target=/root/.npm \
    --mount=type=bind,source=package.json,target=package.json \
    --mount=type=bind,source=package-lock.json,target=package-lock.json \
    npm ci --no-audit --no-fund
COPY . .
# Fetches the pose model once and checks its hash.
RUN npm run build

FROM ${NODE} AS runtime
LABEL org.opencontainers.image.source="https://github.com/muazramzii/MoveRush"
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080
# The server is one file without packages. What it does not need cannot be attacked.
RUN apk upgrade --no-cache \
    && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /opt/yarn-* /usr/local/bin/yarn /usr/local/bin/yarnpkg
WORKDIR /srv
COPY --link --from=build /web/dist ./dist
COPY --link server.mjs headers.mjs proxy.mjs package.json ./
USER 1000:1000
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=5 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:8080/health').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "server.mjs"]
