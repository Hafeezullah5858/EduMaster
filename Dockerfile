FROM node:20-alpine AS api-deps
WORKDIR /build/api
RUN apk add --no-cache openssl
COPY apps/api/package*.json ./
RUN npm install

FROM api-deps AS api-build
WORKDIR /build/api
COPY apps/api/ ./
RUN npx prisma generate && npm run build

FROM node:20-alpine AS web-deps
WORKDIR /build/web
COPY apps/web/package*.json ./
RUN npm install

FROM web-deps AS web-build
WORKDIR /build/web
COPY apps/web/ ./
RUN mkdir -p public && npm run build

FROM node:20-alpine AS runtime
ENV NODE_ENV=production
ENV PORT=3000
ENV API_PORT=4000
RUN apk add --no-cache openssl
WORKDIR /app/api
COPY --from=api-build /build/api/node_modules ./node_modules
COPY --from=api-build /build/api/dist ./dist
COPY --from=api-build /build/api/prisma ./prisma
COPY --from=api-build /build/api/package.json ./package.json
WORKDIR /app/web
COPY --from=web-build /build/web/.next ./.next
COPY --from=web-build /build/web/public ./public
COPY --from=web-build /build/web/node_modules ./node_modules
COPY --from=web-build /build/web/package.json ./package.json
COPY --from=web-build /build/web/next.config.mjs ./next.config.mjs
COPY deploy/ethiodeploy/start.sh /app/start.sh
RUN chmod +x /app/start.sh
EXPOSE 3000
CMD ["sh", "/app/start.sh"]
