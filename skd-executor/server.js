process.env.NODE_APP_INSTANCE = 'skd-executor'

const http = require('http')
const https = require('https')
const express = require('express')
const path = require('path')
const config = require('config')
const RED = require('node-red')
const intel = require('intel')
const getopt = require('node-getopt')
const { DateTime } = require('luxon')
const LuaLoader = require(path.join(__dirname, './util/lua-loader'))
const CertBuilder = require(path.join(__dirname, './util/cert-builder'))

process.env.TZ_OFFSET = DateTime.local().offset
const TzHandler = require(path.join(__dirname, './util/tz-handler'))

const { MqttIntelHandlerAll, MqttIntelHandlerError } = require(path.join(__dirname, './util/mqtt-intel-handlers'))

const opt = getopt.create([
  ['p', 'path=ARG', 'node-red user dir path', path.join(__dirname, './node-red/')],
  ['c', 'configure', 'configure node-red'],
  ['h', 'help', 'display this help']
]).bindHelp().parseSystem()

// Configure logging
intel.config({
  formatters: {
    console: {
      format: '%(date)s %(name)s %(levelname)s: %(message)s',
      datefmt: '%d.%m.%Y %H:%M:%S-%L',
      colorize: true
    },
    mqtt: {
      format: '%(date)s %(name)s %(levelname)s: %(message)s',
      datefmt: '%d.%m.%Y %H:%M:%S-%L',
    }
  },
  handlers: {
    console: {
      class: intel.handlers.Console,
      formatter: 'console',
      level: config.log_level ? intel[config.log_level] : intel.ALL
    },
    mqtt_all: {
      class: MqttIntelHandlerAll,
      formatter: 'mqtt',
      level: intel.ALL
    },
    mqtt_error: {
      class: MqttIntelHandlerError,
      formatter: 'mqtt',
      level: intel.WARNING
    }
  },
  loggers: {
    'EXECUTOR': {
      handlers: ['console', 'mqtt_all', 'mqtt_error'],
      level: intel.ALL
    }
  }
})

// Configure TZ handler
const tzHandler = new TzHandler()
tzHandler.start()

const app = express()

const log = intel.getLogger('EXECUTOR')
log.info(`Using node-red path: ${opt.options.path}`)

// Необработанные исключения
process.on("unhandledRejection", async (err) => {
  log.error("Promise.reject:" + err.message + (err.stack ? err.stack : err));
  setTimeout(() => {
    process.exit(1)
  }, 1000)
});
process.on('uncaughtException', async function (err) {
  log.error("System error: " + err.message + (err.stack ? err.stack : err))
  setTimeout(() => {
    process.exit(1)
  }, 1000)
});

/**
 * @typedef RedisDB
 * @type {object}
 * @property {number} db
 * @property {string} host
 * */

/**
 * @typedef ExecutorConfig
 * @type {object}
 * @property {boolean}  https
 * @property {string}   serial
 * @property {string}   mqtt_server
 * @property {string}   hardware_events_topic
 * @property {string}   access_events_topic
 * @property {string}   access_commands_topic
 * @property {string}   notification_events_topic
 * @property {string}   audit_events_topic
 * @property {string}   log_all_topic
 * @property {string}   log_error_topic
 * @property {string}   config_set_topic
 * @property {string}   config_reply_topic
 * @property {string}   access_point_state_topic
 * @property {string}   automation_topic
 * @property {string}   r3_events_topic
 * @property {string}   r3_commands_topic
 * @property {string}   api_access_topic
 * @property {string}   network_iface_name
 * @property {string}   ca_password
 * @property {string}   log_level
 * @property {RedisDB}  redis_main
 * @property {RedisDB}  redis_config
 * @property {RedisDB}  redis_private
 * @property {string[]} _supported_log_levels
 */

/**
 * @typedef UserAuth
 * @type {object}
 * @property {string} password
 * @property {string} permissions
 * @property {string} username
 */

/**
 * @typedef AdminAuth
 * @type {object}
 * @property {number}     sessionExpiryTime
 * @property {string}     type
 * @property {UserAuth[]} users
 */

/**
 * @typedef FunctionGlobalContext
 * @type {object}
 * @property {ExecutorConfig} skdConfig
 * @property {number}       requestId
 * @property {function}     getLogger
 * @property {LuaLoader}    LuaLoader
 */

/**
 * @typedef SKD_executor_settings
 * @type {object}
 * @property {string}                      httpNodeRoot
 * @property {AdminAuth}                   adminAuth
 * @property {string}                      httpAdminRoot
 * @property {FunctionGlobalContext}       functionGlobalContext
 * @property {string | string[] | boolean} userDir
 * @property {string}                      flowFile
 * @property {boolean}                     flowFilePretty:
 */
const settings = {
  httpAdminRoot: '/',
  httpNodeRoot: '/api',
  flowFile: 'skd-flows.json',
  userDir: opt.options.path,
  flowFilePretty: true,
  functionGlobalContext: { getLogger: name => intel.getLogger(name), requestId: 0, skdConfig: config, LuaLoader },
  // TODO: привязать авторизацию админа из системы
  adminAuth: {
    sessionExpiryTime: 36000,
    type: 'credentials',
    users: [{
      username: 'admin',
      password: '$2a$08$nH7sa9LrATcO8kcXmFXQv.G4OwZ8egDyZBrDnpdJ62mJgWKF2rgD2',
      permissions: '*'
    }]
  }
}

async function startServer() {
  let server
  if (config.https) {
    await CertBuilder.createCert()
    server = https.createServer({ key: CertBuilder.key, cert: CertBuilder.cert }, app)
  } else {
    server = http.createServer(app)
  }

  RED.init(server, settings)

  app.use(settings.httpAdminRoot, RED.httpAdmin)
  app.use(settings.httpNodeRoot, RED.httpNode)

  server.listen(8000, () => {
    log.info(`Started server on ${8000}`)
  })

  RED.start()

  if (opt.options.configure) {
    setTimeout(() => { RED.stop(); server.close() }, 3000)
  }
}

log.info('Loading LUA scripts')
LuaLoader.loadScripts()
  .then(loaded => {
    Object.keys(loaded).forEach(item => log.info(`${item} -> ${loaded[item]}`))
    startServer().catch(err => log.critical(`Error starting server: ${err.message}`))
  })
  .catch(err => {
    log.critical(`Error loading Lua scripts for redis: ${err.message}`)
    startServer().catch(err => log.critical(`Error starting server: ${err.message}`))
  })
