process.env.NODE_APP_INSTANCE = 'skd-node'

const express = require('express')
const bodyParser = require('body-parser')
const intel = require('intel')
const path = require('path')
const config = require('config')
const swaggerUi = require('swagger-ui-express')
const yamljs = require('yamljs')
const request = require('request')
const https = require('https')
const http = require('http')
const getopt = require('node-getopt')
const fs = require('fs')
const { DateTime } = require('luxon')
const AlertsJournalCleaner = require('./util/alerts-journal-cleaner')
const CronJob = require('cron').CronJob;

// Setup timezone
process.env.TZ_OFFSET = DateTime.local().offset

require('events').EventEmitter.defaultMaxListeners = 50

const MqttHandler = require('./util/mqtt-handler/index')
const mqttHandler = new MqttHandler()
mqttHandler.init()
// Configure logging
const { MqttIntelHandlerAll, MqttIntelHandlerError } = require('./util/mqtt-intel-handlers')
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
    'REST': {
      handlers: ['console', 'mqtt_all', 'mqtt_error'],
      level: intel.ALL
    },
    'TEST': {
      handlers: ['console'],
      level: intel.ALL
    }
  }
})

const log = intel.getLogger('REST')

// Необработанные исключения
process.on("unhandledRejection", async (err) => {
  log.error("Promise.reject:" + err.message + (err.stack ? err.stack : err));
});

process.on('uncaughtException', async function (err) {
  log.error("System error: " + err.message + (err.stack ? err.stack : err))
  setTimeout(() => {
    process.exit(1)
  }, 1000)
});

// Models
const AuthUserModel = require('./nosql/auth-user')
const ImageModel = require('./nosql/image')
const PlanImageModel = require('./nosql/access-control-plan-image')
const AuditEventModel = require('./nosql/audit-event')
const AccessEventModel = require('./nosql/access-event')
const NotificationEventModel = require('./nosql/notification-event')
const TtExportConfigModel = require('./nosql/tt-export-config')
const TtReportConfigModel = require('./nosql/tt-report-config')
const StaffModel = require('./nosql/staff')
const IdentifierModel = require('./nosql/identifier')
const VisitorPropertyModel = require('./nosql/visitor-property')
const StaffPropertyModel = require('./nosql/staff-property')
const AccessPointModel = require("./nosql/access-point");

// Utility
const AuthCheck = require('./util/auth-check');
const Notifier = require('./util/notifier');
const CertBuilder = require('./util/cert-builder');
const CaptchaChecker = require('./util/captcha-checker');
const PassportBuilder = require('./util/passport-builder');
const LuaLoader = require('./util/lua-loader');
const SwaggerGenerator = require('./util/swagger-generator');
const sseEmitter = require('./util/sse-emitter');
const configurator = require('./util/configurator');
const replicator = require('./util/replicator');
const onvifHandler = require('./util/onvif/onvif-handler');
const SwaggerBuilder = require('./util/swagger-builder');
const ErrorLogger = require('./util/error-logger');

// Routes
const info = require('./routes/api/info');
const network = require('./routes/api/network');
const date_time = require('./routes/api/date_time');
const auth_users = require('./routes/api/auth_users');
const login = require('./routes/api/login');
const certificate_api = require('./routes/api/certificate');
const extend_session = require('./routes/api/extend_session');
const captcha = require('./routes/api/captcha');
const firmware_update = require('./routes/api/firmware_update');
const licence = require('./routes/api/licence');
const serial = require('./routes/api/serial');
const commands = require('./routes/api/commands');
const controller_search = require('./routes/api/controller_search');
const share_vpn = require('./routes/api/share_vpn');
const vpn = require('./routes/api/vpn');
const staff = require('./routes/api/staff');
const cards = require('./routes/api/cards');
const devices = require('./routes/api/devices');
const access_points = require('./routes/api/access_points');
const access_profiles = require('./routes/api/access_profiles');
const events = require('./routes/api/events');
const schedules = require('./routes/api/schedules');
const directories = require('./routes/api/directories');
const staff_properties = require('./routes/api/staff_properties');
const images = require('./routes/api/images');
const device_search = require('./routes/api/device_search');
const osdp_update = require('./routes/api/osdp_update');
const osdp = require('./routes/api/osdp');
const tt_export = require('./routes/api/tt_export');
const error_codes = require('./routes/api/error_codes');
const user_defined_notifications = require('./routes/api/user_defined_notifications');
const access_points_automations = require('./routes/api/access_points_automations');
const onvif = require('./routes/api/onvif');
const r3 = require('./routes/api/r3');
const tmp_access = require('./routes/api/tmp_access');
const access_confirmation = require('./routes/api/access_confirmation');
const request_access = require('./routes/api/request_access');
const check_access = require('./routes/api/check_access');
const backup = require('./routes/api/backup');
const license_plate_recognition = require('./routes/api/license_plate_recognition');
const biometry = require('./routes/api/biometry');
const biometry_update = require('./routes/api/biometry_update');
const osdp_lines_backup = require('./routes/api/osdp_lines_backup');
const access_control_plan = require('./routes/api/access_control_plan');
const access_control_plan_image = require('./routes/api/access_control_plan_image');
const device_management = require('./routes/api/device_management');
const alerts = require('./routes/api/alerts');
const user_defined_event = require('./routes/api/user_defined_event');
const error_logger = require('./routes/api/error_logger');
const skd_modules = require('./routes/api/skd_modules');
const identifiers = require('./routes/api/identifiers');
const visitors = require('./routes/api/visitors');

const options = [
  ['s', 'swagger-path=ARG', 'path to swagger API definition folder', path.join(__dirname, './swagger/')],
  ['c', 'configure', 'generate swagger staff definition before server start'],
  ['h', 'help', 'display this help']
]
if (process.env.NODE_ENV === 'test') {
  options.push(['R', 'reporter'], ['O', 'reporter-options'])
}
const opt = getopt.create(options).bindHelp().parseSystem()

const app = express()
app.use(bodyParser.json({ limit: '20mb' }))

log.info(`Getting swagger definition from ${opt.options['swagger-path']}`)
SwaggerGenerator.basePath = opt.options['swagger-path']

let swaggerUiMiddleware = swaggerUi.setup({})

function setupSwaggerUi() {
  const url = `${config.https ? 'https' : 'http'}://localhost:${config.port}/api-docs`

  return new Promise(resolve => {
    request({ url: url, rejectUnauthorized: false }, (err, res, body) => {
      if (!err && res.statusCode === 200) {
        log.info('Starting api docs UI')
        swaggerUiMiddleware = swaggerUi.setup(yamljs.parse(body))
      } else {
        if (err) {
          log.error(`Could not start swagger api-doc UI: ${err}`)
        } else {
          log.error(`Could not start swagger api-doc UI: responded with ${res.statusCode}`)
        }
      }
      resolve()
    })
  })
}

// Digest for onvif
const onvifPassport = PassportBuilder.buildOnvifPassport()

async function startServer() {
  // Create server certificate
  let certificate = ''
  try {
    certificate = await CertBuilder.createCert()
  } catch (err) {
    log.warn(`Error building server certificate: ${err.message}`)
  }

  // Configure passport
  // JWT
  let mainPassport = PassportBuilder.buildMainPassport()
  AuthCheck.passport = mainPassport
  let mainPassportMiddleware = mainPassport.initialize()

  // Generate swagger staff api specification
  if (opt.options.configure || (await SwaggerGenerator.checkNotExistsAndChanged('staff')) || process.env.NODE_ENV === 'test') {
    await SwaggerGenerator.generateDefinition('staff')
  }

  if (opt.options.configure || (await SwaggerGenerator.checkNotExistsAndChanged('visitor')) || process.env.NODE_ENV === 'test') {
    await SwaggerGenerator.generateDefinition('visitor')
  }

  // Schedule events cleanup
  const eventCleaner = require(path.join(__dirname, 'util/event-cleaner'))
  eventCleaner.armCleanupTimer()

  await configurator.readLicenceFile()
  app.use('/api/captcha', captcha)
  if (configurator.is_basic_licence) {
    log.info(`Current licence is BASIC`)
  } else {
    log.info(`Current licence is ENTERPRISE`)
  }

  app.use('/api/v1/firmware_update', AuthCheck.checkFunc, firmware_update)
  app.use('/api/v1/osdp_update', AuthCheck.checkFunc, osdp_update)
  app.use('/api/v1/licence', AuthCheck.checkFunc, licence)
  app.use('/api/v1/backup', AuthCheck.checkFunc, backup)

  // Init swagger
  log.info(`Starting swagger middleware initialization`)
  const swaggerPath = path.join(opt.options['swagger-path'], 'swagger.yaml')
  let swaggerCtx = await SwaggerBuilder.build(app, swaggerPath)
  app.use('/api-docs/ui', swaggerUi.serve, (req, res, next) => swaggerUiMiddleware(req, res, next))

  // Swagger middleware wrapper
  Object.keys(swaggerCtx).forEach(key => {
    for (let i = 0; i < swaggerCtx[key].length; ++i) {
      app.use((req, res, next) => {
        const func = swaggerCtx[key][i]
        if (func) {
          func(req, res, next)
        } else {
          next()
        }
      })
    }
  })

  log.info(`Swagger init completed`)

  // Static files
  app.use(express.static(path.join(__dirname, config.model_name === 'global' ? 'public-global' : 'public-strazh')))

  // Passport authentication middleware wrapper
  app.use((req, res, next) => mainPassportMiddleware(req, res, next))

  // Routings
  app.use('/api/v1/login', CaptchaChecker.check_middleware, login)
  app.use('/api/v1/extend_session', AuthCheck.checkFunc, extend_session)
  app.use('/api/v1/cards', AuthCheck.checkFunc, cards)
  app.use('/api/v1/identifiers', AuthCheck.checkFunc, identifiers)
  app.use('/api/v1/staff', AuthCheck.checkFunc, staff)
  app.use('/api/v1/visitors', AuthCheck.checkFunc, visitors)
  app.use('/api/v1/devices', AuthCheck.checkFunc, devices)
  app.use('/api/v1/access_points', AuthCheck.checkFunc, access_points)
  app.use('/api/v1/access_profiles', AuthCheck.checkFunc, access_profiles)
  app.use('/api/v1/audit_events/user_defined', AuthCheck.checkAdminFunc, (req, _res, next) => { req.UserEventModel = AuditEventModel; next() }, user_defined_event)
  app.use('/api/v1/audit_events', AuthCheck.checkFunc, (req, _res, next) => { req.EventModel = AuditEventModel; next() }, events)
  app.use('/api/v1/access_events/user_defined', AuthCheck.checkAdminFunc, (req, _res, next) => { req.UserEventModel = AccessEventModel; next() }, user_defined_event)
  app.use('/api/v1/access_events', AuthCheck.checkFunc, (req, _res, next) => { req.EventModel = AccessEventModel; next() }, events)
  app.use('/api/v1/notification_events/user_defined_notifications', AuthCheck.checkFunc, user_defined_notifications)
  app.use('/api/v1/notification_events/error_codes', AuthCheck.checkFunc, error_codes)
  app.use('/api/v1/notification_events/user_defined', AuthCheck.checkAdminFunc, (req, _res, next) => { req.UserEventModel = NotificationEventModel; next() }, user_defined_event)
  app.use('/api/v1/notification_events', AuthCheck.checkFunc, (req, _res, next) => { req.EventModel = NotificationEventModel; next() }, events)
  app.use('/api/v1/schedules', AuthCheck.checkFunc, schedules)
  app.use('/api/v1/info', AuthCheck.checkFunc, info)
  app.use('/api/v1/directories', AuthCheck.checkFunc, directories)
  app.use('/api/v1/staff_properties', AuthCheck.checkFunc,(req, _res, next) => { req.Model = StaffPropertyModel; next() }, staff_properties)
  app.use('/api/v1/visitors_properties', AuthCheck.checkFunc,(req, _res, next) => { req.Model = VisitorPropertyModel; next() }, staff_properties)
  app.use('/api/v1/commands', AuthCheck.checkFunc, commands)
  app.use('/api/v1/images', AuthCheck.checkFunc, images)
  app.use('/api/v1/network', AuthCheck.checkFunc, network)
  app.use('/api/v1/date_time', AuthCheck.checkFunc, date_time)
  app.use('/api/v1/device_search', AuthCheck.checkFunc, device_search)
  app.use('/api/v1/auth_users', AuthCheck.checkFunc, auth_users)
  app.use('/api/v1/certificate', AuthCheck.checkFunc, certificate_api)
  app.use('/api/v1/controller_search', AuthCheck.checkFunc, controller_search)
  app.use('/api/v1/share_vpn', AuthCheck.checkFunc, share_vpn)
  app.use('/api/v1/vpn', AuthCheck.checkFunc, vpn)
  app.use('/api/v1/osdp', AuthCheck.checkFunc, osdp)
  app.use('/api/v1/serial', serial)
  app.get('/api/v1/licence', (_req, res) => res.status(200).json({ licence: configurator.is_basic_licence ? 'BASIC' : 'ENTERPRISE' }))
  app.use('/api/v1/tt_export', AuthCheck.checkFunc, (req, _res, next) => { req.ConfigModel = TtExportConfigModel; next() }, tt_export)
  app.use('/api/v1/tt_report', AuthCheck.checkFunc, (req, _res, next) => { req.ConfigModel = TtReportConfigModel; next() }, tt_export)
  app.use('/api/v1/access_points_automations', AuthCheck.checkFunc, access_points_automations)
  app.use('/api/v1/onvif', AuthCheck.checkFunc, onvif)
  app.use('/api/v1/r3', AuthCheck.checkFunc, r3)
  app.use('/api/v1/tmp_access', AuthCheck.checkFunc, tmp_access)
  app.use('/api/v1/access_confirmation', AuthCheck.checkFunc, access_confirmation)
  app.use('/api/v1/request_access', AuthCheck.checkFunc, request_access)
  app.use('/api/v1/license_plate_recognition', AuthCheck.checkFunc, license_plate_recognition)
  app.use('/api/v1/biometry', AuthCheck.checkFunc, biometry)
  app.use('/api/v1/biometry_update', AuthCheck.checkFunc, biometry_update)
  app.use('/api/v1/check_access', AuthCheck.checkFunc, check_access)
  app.use('/api/v1/osdp_lines_backup', AuthCheck.checkFunc, osdp_lines_backup)
  app.use('/api/v1/access_control_plans', AuthCheck.checkFunc, access_control_plan)
  app.use('/api/v1/plan_images', AuthCheck.checkFunc, access_control_plan_image)
  app.use('/api/v1/device_management', AuthCheck.checkFunc, device_management)
  app.use('/api/v1/alerts', AuthCheck.checkFunc, alerts)
  app.use('/api/v1/error_logger', AuthCheck.checkFunc, error_logger)
  app.use('/api/v1/skd_modules', AuthCheck.checkFunc, skd_modules)

  // SSE
  app.use('/sse', AuthCheck.checkFunc, (req, res) => sseEmitter.onConnection(req, res))

  // Subscribe on executor, dispatcher and rest error mqqt topics, record logs to db
  ErrorLogger.init()

  // ZKTeco server
  const zserver = require('./util/zkteco/zkteco-push-server')
  app.use(bodyParser.raw({
    inflate: true,
    limit: '100mb',
    type: 'application/push'
  }))
  app.use(bodyParser.text({ limit: '100mb' }))
  app.use('/iclock', await zserver.init())

  log.info(`Successfully initialized API routes`)

  // Error handling
  app.use((err, _req, res, _next) => {
    err.status = err.status || 500
    log.error(`Error with status ${err.status}: ${err.message} ${err.stack ? err.stack : ""}`)
    res.status(err.status).json({ success: false, message: err.message })
  })

  // Load lua scripts to Redis
  try {
    log.info('Loading LUA scripts')
    const loaded = await LuaLoader.loadScripts()
    Object.keys(loaded).forEach(item => log.info(`${item} -> ${loaded[item]}`))
    replicator.init(ImageModel, PlanImageModel)
  } catch (err) {
    log.critical(`Error loading LUA scripts to Redis: ${err.message}`)
  }

  AlertsJournalCleaner.clearEvents().catch(err => {
    log.error(`Error clearing alerts events: ${err}`)
  })

  // Default auth user
  AuthUserModel.createDefault().catch(err => log.error(`Error creating default user: ${err.message}`))
  AccessPointModel.createDefault().catch(err => log.error(`Error creating default access points schema: ${err.message}`))

  // Initializes non-existing indexes for indexes:staff:surname zset
  StaffModel.initSurnameIndexes().catch(err => log.error(`Error init surname indexes: ${err.message}`))
  IdentifierModel.initIndexes().catch(err => log.error(`Error init indexes: ${err.message}`))

  const deleteExpiredIdentifiersJob = new CronJob('0 0 * * *', function() {
    IdentifierModel.deleteExpiredIdentifiers().catch(err => log.error(`Error deleting expired identifiers: ${err.message}`))
  })

  deleteExpiredIdentifiersJob.start();

  // Boot preconfig
  if (fs.existsSync(`${__dirname}/config/preconfig/current.json`)) {
    let manifest = {}
    try {
      manifest = JSON.parse(fs.readFileSync(`${__dirname}/config/preconfig/current.json`).toString("utf8"))
    } catch (err) {
      log.error(`Preconfig manifest read error: ${err.message}`)
    }
    if (manifest.loader) {
      let loader
      try {
        loader = new (require(`${__dirname}/config/preconfig/${manifest.name}/${manifest.loader}`))()
      } catch (err) {
        log.error(`Preconfig loader read error: ${err.message}`)
      }
      await loader.main(manifest.preconfig).catch(err => {
        log.error(`Preconfig main execution error: ${err.message}`)
      })
    }
  }

  // Onvif HTTP server
  const onvifApp = express()
  onvifApp.use(bodyParser.raw({ type: '*/*' }))
  // Authenticate ONVIF path
  if (config.onvif_auth) {
    onvifApp.use(onvifPassport.initialize())
    onvifApp.all('/onvif/device_service/event', onvifPassport.authenticate('digest', { session: false }))
    onvifApp.all('/onvif/device_service/pull_point_subscription', onvifPassport.authenticate('digest', { session: false }))
  }
  const onvifServer = http.createServer(onvifApp)
  onvifApp.use('/', (req, _res, next) => {
    log.warn('Got request for 969 ' + req.url)
    log.warn(`Raw request: ${req.body}`)
    next()
  })
  onvifServer.listen(config.onvif_port, () => onvifHandler.start(onvifApp))

  let srv
  let redirHttp
  let httpSrv
  if (config.https) {
    srv = https.createServer(certificate, app)
    redirHttp = express()
    redirHttp.get('/api/v1/serial', (_req, res) => res.status(200).send(config.serial))
    redirHttp.get('*', (req, res) => { res.redirect('https://' + req.headers.host + req.url) })
    httpSrv = redirHttp.listen(8080)
  } else {
    srv = http.createServer(app)
  }

  srv.listen(config.port, () => {
    log.info(`Started server on port ${config.port}`)
    app.emit('SkdStarted', srv)

    // Notify about server start
    Notifier.notify(Notifier.INFO, 'REST API сервер запущен', Notifier.SRC_SERVICE, 'REST API сервер')

    setupSwaggerUi()
  })

  srv.on('close', () => {
    log.info(`Server closed`)
    if (process.env.NODE_ENV === 'test') {
      eventCleaner.disarmCleanupTimer()
      replicator.cleanup()
      process.emit('SkdClose')
      setTimeout(() => process.exit(), 2000)
    }
  })

  process.on('CloseSkd', () => {
    log.info(`Closing server`)

    eventCleaner.disarmCleanupTimer()
    replicator.cleanup()
    onvifHandler.stop()
    process.emit('SkdClose')
    srv.close()
    if (redirHttp) {
      httpSrv.close()
    }

    setTimeout(() => {
      log.critical(`Server close timeout expired, forcing to shut down...`)
      process.exit()
    }, 5000)
  })

  process.on('UpdateCert', async () => {
    if (config.https) {
      try {
        log.info('Updating server certificate')
        const newCert = await CertBuilder.createCert()
        srv.setSecureContext(newCert)

        // Reconfigure passport
        mainPassport = PassportBuilder.buildMainPassport()
        AuthCheck.passport = mainPassport
        mainPassportMiddleware = mainPassport.initialize()
      } catch (err) {
        log.warn(`Error rebuilding server certificate: ${err.message}`)
      }
    }
  })

  process.on('StaffPropsChanged', async () => {
    try {
      log.info(`Starting swagger middleware reinitialization`)
      await SwaggerGenerator.generateDefinition('staff')
      await SwaggerGenerator.generateDefinition('visitor')
      swaggerCtx = await SwaggerBuilder.build(app, swaggerPath)
      setupSwaggerUi()
      log.info('Swagger reinitialization completed')
    } catch (err) {
      log.error(`Error reinitializing swagger: ${err.message}`)
    }
  })
}

startServer().catch(err => { log.critical(`Server startup error: ${err.message}`) })

module.exports = app
