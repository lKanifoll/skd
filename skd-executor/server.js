process.env.NODE_APP_INSTANCE = 'skd-executor'

const http = require('http')
const express = require('express')
const path = require('path')
const config = require('config')
const RED = require('node-red')
const intel = require('intel')
const homedir = require('os').homedir()

// Configure logging
intel.basicConfig({
  format: {
    format: '%(date)s %(name)s %(levelname)s: %(message)s',
    datefmt: '%d.%m.%Y %H:%M:%S-%L',
    colorize: true
  },
  level: intel.ALL
})

function getLogger(name) {
  return intel.getLogger(name)
}

const app = express()
const server = http.createServer(app)

const settings = {
  httpAdminRoot: '/',
  httpNodeRoot: '/api',
  userDir: path.join(homedir, '/.node-red/'),
  functionGlobalContext: { getLogger: getLogger, requestId: 0, skdConfig: config }
}

RED.init(server, settings)
app.use(settings.httpAdminRoot, RED.httpAdmin)
app.use(settings.httpNodeRoot, RED.httpNode)

server.listen(8000)

RED.start()
