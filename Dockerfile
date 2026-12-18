# syntax=docker/dockerfile:1

# ---- build: install everything, run the tests' type checks implicitly via the build, bundle the web app
FROM node:25-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN npm ci
COPY . .
RUN npm run build

# ---- runtime: production dependencies, server sources, built web app and content
FROM node:25-alpine
ENV NODE_ENV=production \
    PORT=3000 \
    DATABASE_FILE=/data/office-games.sqlite
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN npm ci --omit=dev --workspace @office-games/server --include-workspace-root
COPY --from=build /app/packages/shared/src packages/shared/src
COPY --from=build /app/apps/server/src apps/server/src
COPY --from=build /app/apps/server/tsconfig.json apps/server/tsconfig.json
COPY --from=build /app/tsconfig.base.json tsconfig.base.json
COPY --from=build /app/apps/web/dist apps/web/dist
COPY --from=build /app/content content
RUN mkdir -p /data && chown -R node:node /data
USER node
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
WORKDIR /app/apps/server
CMD ["node", "--import", "tsx", "src/main.ts"]
