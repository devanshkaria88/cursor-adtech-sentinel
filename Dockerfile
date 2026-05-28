# Sentinel MCP server — deployable on Alpic or any container host.
FROM node:22-slim AS build
WORKDIR /app
COPY package.json ./
RUN npm install
COPY tsconfig.json ./
COPY src ./src
RUN npm run build:server

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json ./
RUN npm install --omit=dev
COPY --from=build /app/dist ./dist
# Alpic injects PORT; the MCP entry uses MCP_PORT ?? PORT ?? 8788.
EXPOSE 8788
CMD ["node", "dist/mcp/server.js"]
