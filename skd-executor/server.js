process.env.NODE_APP_INSTANCE = 'skd-executor'

const http = require('http')
const express = require('express')
const path = require('path')
const config = require('config')
const RED = require('node-red')
const intel = require('intel')
const getopt = require('node-getopt')

const opt = getopt.create([
  ['p', 'path=ARG', 'node-red user dir path', path.join(__dirname, './node-red/')],
  ['c', 'configure', 'configure node-red'],
  ['h', 'help', 'display this help']
]).bindHelp().parseSystem()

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

const log = intel.getLogger('EXECUTOR')
log.info(`Using node-red path: ${opt.options.path}`)

const settings = {
  httpAdminRoot: '/',
  httpNodeRoot: '/api',
  flowFile: 'skd-flows.json',
  userDir: opt.options.path,
  functionGlobalContext: { getLogger: getLogger, requestId: 0, skdConfig: config }
}

RED.init(server, settings)

app.use(settings.httpAdminRoot, RED.httpAdmin)
app.use(settings.httpNodeRoot, RED.httpNode)

server.listen(8000)

RED.start()

if (opt.options.configure) {
  setTimeout(() => { RED.stop(); server.close() }, 3000)
}
