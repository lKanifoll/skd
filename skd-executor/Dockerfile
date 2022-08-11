FROM node:16.16.0-bullseye
RUN mkdir -p /home/node/skd/skd-executor && chown -R node:node /home/node/skd/skd-executor
WORKDIR /home/node/skd/skd-executor
COPY --chown=node:node ./package*.json ./
COPY --chown=node:node . .
RUN sed -i 's+mqtt://localhost+mqtt://192.168.8.22+g' config/default-skd-executor.json
RUN sed -i 's/"host":\ "localhost"/"host":\ "192.168.8.11"/g' config/default-skd-executor.json
RUN sed -i 's/"network_iface_name":.*/"network_iface_name":\ "eth0",/g' config/default-skd-executor.json
# Main
RUN npm ci --only=production install
# node-red-contrib-skd
WORKDIR /home/node/skd/skd-executor/node-red-contrib-skd
RUN npm ci --only=production install
# node-red
WORKDIR /home/node/skd/skd-executor/node-red
RUN npm ci --only=production install
# Start
USER node
WORKDIR /home/node/skd/skd-executor
EXPOSE 8000
CMD ["node", "server.js"]
