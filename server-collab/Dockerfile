FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --include=dev
COPY . .
RUN npm run build
FROM node:24-alpine
WORKDIR /app
COPY --from=build /app/dist ./dist
COPY server-collab ./server-collab
ENV PORT=3000 OSD_DATA_DIR=/data OSD_DIST_DIR=/app/dist
VOLUME /data
EXPOSE 3000
CMD ["node", "server-collab/server.mjs"]
