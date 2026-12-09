FROM node:26-alpine AS build
RUN apk upgrade --no-cache
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
# TanStack Start builds an SSR server; the node-server preset makes it runnable under Node on AppJet.
ENV NITRO_PRESET=node-server
RUN npm run build

FROM node:26-alpine
# The date keys the build cache so this layer installs today's OS fixes; AppJet keeps it current on deploy.
RUN echo "os-refresh 2026-12-09" && apk upgrade --no-cache
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV NITRO_HOST=0.0.0.0
ENV HOST=0.0.0.0
COPY --from=build /app/.output ./.output
RUN mkdir -p /app /home/appjet && chown -R 10001:10001 /app /home/appjet
ENV HOME=/home/appjet
USER 10001:10001
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
