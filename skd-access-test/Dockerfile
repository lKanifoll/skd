FROM node:latest
RUN mkdir -p /usr/src/skd-access-test && chown -R node:node /usr/src/skd-access-test
WORKDIR /usr/src/skd-access-test
USER node
COPY --chown=node:node package*.json ./
RUN npm install
COPY --chown=node:node . .
CMD ["npx", "mocha", "index.js", "-R", "mochawesome", "-O", "reportDir=mocha_report"]

