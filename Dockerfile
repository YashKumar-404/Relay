FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --include=dev --no-audit --no-fund
COPY . .
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json tsconfig.json ./
COPY server ./server
COPY src/model.ts ./src/model.ts
RUN mkdir data && chown node:node data
USER node
ENV HOST=0.0.0.0 PORT=4200
EXPOSE 4200
CMD ["node", "--import", "tsx", "server/index.ts"]
