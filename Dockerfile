FROM node:24-slim AS deps
WORKDIR /app
RUN npm install -g pnpm@9.15.9
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY apps/server/package.json apps/server/
COPY packages/game-core/package.json packages/game-core/
COPY packages/bots/package.json packages/bots/
COPY packages/shared/package.json packages/shared/

FROM deps AS server
RUN pnpm install --frozen-lockfile --prod --filter "@game/server..."
COPY tsconfig.base.json ./
COPY packages packages
COPY apps/server apps/server
# Ví xu nằm ở đây; docker-compose.yml gắn ổ lưu riêng vào.
RUN mkdir /data && chown node:node /data
ENV NODE_ENV=production DATA_FILE=/data/hoi-lang.db
USER node
WORKDIR /app/apps/server
EXPOSE 2567
CMD ["node_modules/.bin/tsx", "src/index.ts"]

FROM deps AS web-build
RUN pnpm install --frozen-lockfile --filter "@game/web..."
COPY tsconfig.base.json ./
COPY packages packages
COPY apps/web apps/web
RUN pnpm --filter @game/web build

FROM node:24-slim AS web
WORKDIR /app
COPY --from=web-build /app/apps/web/.output .
ENV NODE_ENV=production
USER node
EXPOSE 3000
CMD ["node", "server/index.mjs"]
