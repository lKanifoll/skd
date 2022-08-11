FROM node:16.16.0-bullseye
RUN mkdir -p /usr/src/skd/skd-rest && chown -R node:node /usr/src/skd/skd-rest
WORKDIR /usr/src/skd/skd-rest
COPY package*.json ./
USER node
RUN npm ci --only=production install
COPY --chown=node:node . .
EXPOSE 8080
EXPOSE 5000
CMD ["node", "server.js"]
