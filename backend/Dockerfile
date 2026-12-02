FROM node:24-slim AS deps
# Needed if better-sqlite3 has to be compiled.
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:24-slim
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
RUN mkdir -p data && chown node:node data
USER node
EXPOSE 5000
CMD ["node", "src/server.js"]
