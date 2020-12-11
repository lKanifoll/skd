FROM node:12.18.2-stretch
RUN mkdir -p /home/node/skd/skd-executor && chown -R node:node /home/node/skd/skd-executor
WORKDIR /home/node/skd/skd-executor
COPY --chown=node:node ./package*.json ./
COPY --chown=node:node . .
# Main
RUN npm ci --only=production install
# node-red-contrib-skd
WORKDIR /home/node/skd-executor/node-red-contrib-skd
COPY --chown=node:node ./node-red-contrib-skd/package*.json ./
RUN npm install
# node-red
WORKDIR /home/node/skd-executor/node-red
COPY --chown=node:node ./node-red/package*.json ./
RUN npm install
# Start
USER node
WORKDIR /home/node/skd/skd-executor
EXPOSE 8000
CMD ["node", "server.js"]
