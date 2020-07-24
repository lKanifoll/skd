process.env.NODE_APP_INSTANCE = 'skd-node'

const express = require('express')
const bodyParser = require('body-parser')
const intel = require('intel')
const path = require('path')
const swagger = require('swagger-express-middleware')
const config = require('config')
const swaggerUi = require('swagger-ui-express')
const yamljs = require('yamljs')
const request = require('request')
const https = require('https')
const http = require('http')
const getopt = require('node-getopt')
const passport = require('passport')
const JwtStrategy = require('passport-jwt').Strategy
const DigestStrategy = require('passport-http').DigestStrategy
const ExtractJwt = require('passport-jwt').ExtractJwt
const { DateTime } = require('luxon')

// Setup timezone
process.env.TZ_OFFSET = DateTime.local().offset

require('events').EventEmitter.defaultMaxListeners = 50

// Configure logging
const { MqttIntelHandlerAll, MqttIntelHandlerError } = require(path.join(__dirname, './util/mqtt-intel-handlers'))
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
    }
  }
})

// Import routes
const staff = require(path.join(__dirname, 'routes/api/staff'))
const cards = require(path.join(__dirname, 'routes/api/cards'))
const devices = require(path.join(__dirname, 'routes/api/devices'))
const access_points = require(path.join(__dirname, 'routes/api/access_points'))
const access_profiles = require(path.join(__dirname, 'routes/api/access_profiles'))
const events = require(path.join(__dirname, 'routes/api/events'))
const schedules = require(path.join(__dirname, 'routes/api/schedules'))
const info = require(path.join(__dirname, 'routes/api/info'))
const directories = require(path.join(__dirname, 'routes/api/directories'))
const staff_properties = require(path.join(__dirname, 'routes/api/staff_properties'))
const commands = require(path.join(__dirname, 'routes/api/commands'))
const images = require(path.join(__dirname, 'routes/api/images'))
const network = require(path.join(__dirname, 'routes/api/network'))
const date_time = require(path.join(__dirname, 'routes/api/date_time'))
const device_search = require(path.join(__dirname, 'routes/api/device_search'))
const auth_users = require(path.join(__dirname, 'routes/api/auth_users'))
const login = require(path.join(__dirname, 'routes/api/login'))
const firmware_update = require(path.join(__dirname, 'routes/api/firmware_update'))
const osdp_update = require(path.join(__dirname, 'routes/api/osdp_update'))
const certificate_api = require(path.join(__dirname, 'routes/api/certificate'))
const extend_session = require(path.join(__dirname, 'routes/api/extend_session'))
const controller_search = require(path.join(__dirname, 'routes/api/controller_search'))
const share_vpn = require(path.join(__dirname, 'routes/api/share_vpn'))
const vpn = require(path.join(__dirname, 'routes/api/vpn'))
const osdp = require(path.join(__dirname, 'routes/api/osdp'))
const serial = require(path.join(__dirname, 'routes/api/serial'))
const tt_export = require(path.join(__dirname, 'routes/api/tt_export'))
const error_codes = require(path.join(__dirname, 'routes/api/error_codes'))
const user_defined_notifications = require(path.join(__dirname, 'routes/api/user_defined_notifications'))
const access_points_automations = require(path.join(__dirname, 'routes/api/access_points_automations'))
const captcha = require(path.join(__dirname, 'routes/api/captcha'))
const onvif = require(path.join(__dirname, 'routes/api/onvif'))
const licence = require(path.join(__dirname, 'routes/api/licence'))
const r3 = require(path.join(__dirname, 'routes/api/r3'))
const tmp_access = require(path.join(__dirname, 'routes/api/tmp_access'))

const AuditEventModel = require(path.join(__dirname, './nosql/audit-event'))
const AccessEventModel = require(path.join(__dirname, './nosql/access-event'))
const NotificationEventModel = require(path.join(__dirname, './nosql/notification-event'))
const TtExportConfigModel = require(path.join(__dirname, './nosql/tt-export-config'))
const TtReportConfigModel = require(path.join(__dirname, './nosql/tt-report-config'))
const ImageModel = require(path.join(__dirname, './nosql/image'))
const LuaLoader = require(path.join(__dirname, './util/lua-loader'))
const replicator = require(path.join(__dirname, './util/replicator'))
const SwaggerGenerator = require(path.join(__dirname, './util/swagger-generator'))
const RequestError = require(path.join(__dirname, './util/request-error'))
const AuthUserModel = require(path.join(__dirname, './nosql/auth-user'))
const AuthCheck = require(path.join(__dirname, './util/auth-check'))
const sseEmitter = require(path.join(__dirname, './util/sse-emitter'))
const Notifier = require(path.join(__dirname, './util/notifier'))
const CertBuilder = require(path.join(__dirname, './util/cert-builder'))
const CaptchaChecker = require(path.join(__dirname, './util/captcha-checker'))
const onvifHandler = require(path.join(__dirname, './util/onvif/onvif-handler'))
const configurator = require(path.join(__dirname, './util/configurator'))

const opt = getopt.create([
  ['s', 'swagger-path=ARG', 'path to swagger API definition folder', path.join(__dirname, './swagger/')],
  ['c', 'configure', 'generate swagger staff definition before server start'],
  ['h', 'help', 'display this help']
]).bindHelp().parseSystem()

const log = intel.getLogger('REST')
const app = express()
app.use(bodyParser.json({ limit: '20mb' }))

log.info(`Getting swagger definition from ${opt.options['swagger-path']}`)
SwaggerGenerator.basePath = opt.options['swagger-path']

// Configure passport
// JWT
passport.use(new JwtStrategy({
  jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
  secretOrKey: 'chaosphere'
}, (jwtPayload, done) => {
  AuthUserModel.findById(jwtPayload.login)
    .then(user => {
      if (jwtPayload.exp*1000 < Date.now()) {
        log.warning(`Trying to login with expired token as ${jwtPayload.login}`)
        return done(new RequestError(401, `${jwtPayload.login} token expired`))
      }

      if (user) {
        return done(null, user)
      }

      const message = `Trying to log in as non-existant user ${jwtPayload.login}!`
      log.warning(message)
      return done(new RequestError(401, message), false)
    })
    .catch(err => {
      const message = `Error getting authorization user ${jwtPayload.login} from db: ${err.message}`
      log.error(message)
      return done(new Error(message), false)
    })
}))
passport.serializeUser((user, done) => done(null, user.login))
passport.deserializeUser((login, done) => {
  AuthUserModel.findById(login).then(user => done(null, user)).catch(err => done(err, false))
})

// Digest for onvif
const onvifPassport = new passport.Passport()
onvifPassport.use(new DigestStrategy({ qop: 'auth', realm: 'strazh.rubezh' }, (username, done) => {
  onvifHandler.getUser()
    .then(user => {
      if (user.login !== username) { return done(null, false) }
      if (user) { done(null, user, user.password) }
    })
    .catch(err => {
      const message = `Error getting ONVIF user ${username}: ${err.message}`
      log.error(message)
      return done(new Error(message), false)
    })
}))

async function startServer() {
  if (opt.options.configure) {
    await SwaggerGenerator.generateStaff()
  }

  const middleware = new swagger.Middleware(app)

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

  app.use('/api/v1/firmware_update', AuthCheck.admin_check, firmware_update)
  app.use('/api/v1/osdp_update', AuthCheck.admin_check, osdp_update)
  app.use('/api/v1/licence', AuthCheck.admin_check, licence)

  // Init swagger
  log.info(`Starting swagger middleware initialization`)
  middleware.init(path.join(opt.options['swagger-path'], 'swagger.yaml'), async () => {
    app.use(
      middleware.metadata(),
      middleware.CORS(),
      middleware.files(),
      middleware.parseRequest(),
      middleware.validateRequest(),
      middleware.files({ apiPath: '/api-docs' })
    )
    log.info(`Swagger init completed`)

    // Static files
    app.use(express.static(path.join(__dirname, config.model_name === 'global' ? 'public-global' : 'public-strazh')))

    // Passport authentication
    app.use(passport.initialize())

    // Routings
    app.use('/api/v1/login', CaptchaChecker.check_middleware, login)
    app.use('/api/v1/extend_session', AuthCheck.manager_check, extend_session)
    app.use('/api/v1/cards', AuthCheck.manager_check, cards)
    app.use('/api/v1/staff', AuthCheck.manager_check, staff)
    app.use('/api/v1/devices', AuthCheck.admin_check, devices)
    app.use('/api/v1/access_points', AuthCheck.manager_check, access_points)
    app.use('/api/v1/access_profiles', AuthCheck.manager_check, access_profiles)
    app.use('/api/v1/audit_events', AuthCheck.user_check, (req, _res, next) => { req.EventModel = AuditEventModel; next() }, events)
    app.use('/api/v1/access_events', AuthCheck.user_check, (req, _res, next) => { req.EventModel = AccessEventModel; next() }, events)
    app.use('/api/v1/notification_events/user_defined_notifications', AuthCheck.admin_check, user_defined_notifications)
    app.use('/api/v1/notification_events/error_codes', AuthCheck.user_check, error_codes)
    app.use('/api/v1/notification_events', AuthCheck.user_check, (req, _res, next) => { req.EventModel = NotificationEventModel; next() }, events)
    app.use('/api/v1/schedules', AuthCheck.manager_check, schedules)
    app.use('/api/v1/info', AuthCheck.user_check, info)
    app.use('/api/v1/directories', AuthCheck.manager_check, directories)
    app.use('/api/v1/staff_properties', AuthCheck.manager_check, staff_properties)
    app.use('/api/v1/commands', AuthCheck.manager_check, commands)
    app.use('/api/v1/images', AuthCheck.user_check, images)
    app.use('/api/v1/network', AuthCheck.admin_check, network)
    app.use('/api/v1/date_time', AuthCheck.admin_check, date_time)
    app.use('/api/v1/device_search', AuthCheck.admin_check, device_search)
    app.use('/api/v1/auth_users', AuthCheck.admin_check, auth_users)
    app.use('/api/v1/certificate', AuthCheck.user_check, certificate_api)
    app.use('/api/v1/controller_search', AuthCheck.admin_check, controller_search)
    app.use('/api/v1/share_vpn', AuthCheck.admin_check, share_vpn)
    app.use('/api/v1/vpn', AuthCheck.admin_check, vpn)
    app.use('/api/v1/osdp', AuthCheck.admin_check, osdp)
    app.use('/api/v1/serial', serial)
    app.get('/api/v1/licence', (_req, res) => res.status(200).json({ licence: configurator.is_basic_licence ? 'BASIC' : 'ENTERPRISE' }))
    app.use('/api/v1/tt_export', AuthCheck.manager_check, (req, _res, next) => { req.ConfigModel = TtExportConfigModel; next() }, tt_export)
    app.use('/api/v1/tt_report', AuthCheck.manager_check, (req, _res, next) => { req.ConfigModel = TtReportConfigModel; next() }, tt_export)
    app.use('/api/v1/access_points_automations', AuthCheck.admin_check, access_points_automations)
    app.use('/api/v1/onvif', AuthCheck.admin_check, onvif)
    app.use('/api/v1/r3', AuthCheck.admin_check, r3)
    app.use('/api/v1/tmp_access', AuthCheck.admin_check, tmp_access)

    // SSE
    app.use('/sse', AuthCheck.user_check, (req, res) => sseEmitter.onConnection(req, res))

    log.info(`Successfully initialized API routes`)

    // Error handling
    app.use((err, _req, res, _next) => {
      err.status = err.status || 500
      log.error(`Error with status ${err.status}: ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })

    // Load lua scripts to Redis
    try {
      log.info('Loading LUA scripts')
      const loaded = await LuaLoader.loadScripts()
      Object.keys(loaded).forEach(item => log.info(`${item} -> ${loaded[item]}`))
      replicator.init(ImageModel)
    } catch (err) {
      log.critical(`Error loading LUA scripts to Redis: ${err.message}`)
    }

    // Default auth user
    AuthUserModel.createDefault().catch(err => log.error(`Error creating default user: ${err.message}`))

    // Create server certificate
    const certificate = await CertBuilder.createCert()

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

      let url = `https://localhost:${config.port}/api-docs`
      if (!config.https) {
        url = `http://localhost:${config.port}/api-docs`
      }

      request({ url: url, rejectUnauthorized: false }, (err, res, body) => {
        if (!err && res.statusCode === 200) {
          log.info('Starting api docs UI')
          app.use('/api-docs/ui', swaggerUi.serve, swaggerUi.setup(yamljs.parse(body)))
        } else {
          if (err) { log.error(`Could not start swagger api-doc UI: ${err}`) }
          else { log.error(`Could not start swagger api-doc UI: responded with ${res.statusCode}`) }
        }
      })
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
  })
}

startServer().catch(err => { log.critical(`Server startup error: ${err.message}`) })

module.exports = app
