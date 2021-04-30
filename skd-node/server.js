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
    },
    'TEST': {
      handlers: ['console'],
      level: intel.ALL
    }
  }
})

// Models
const AuthUserModel = require(path.join(__dirname, './nosql/auth-user'))
const ImageModel = require(path.join(__dirname, './nosql/image'))
const AuditEventModel = require(path.join(__dirname, './nosql/audit-event'))
const AccessEventModel = require(path.join(__dirname, './nosql/access-event'))
const NotificationEventModel = require(path.join(__dirname, './nosql/notification-event'))
const TtExportConfigModel = require(path.join(__dirname, './nosql/tt-export-config'))
const TtReportConfigModel = require(path.join(__dirname, './nosql/tt-report-config'))

// Utility
const [
  AuthCheck, Notifier, CertBuilder, CaptchaChecker, RequestError, LuaLoader,
  SwaggerGenerator, sseEmitter, configurator, replicator, onvifHandler
] = [
  'auth-check', 'notifier', 'cert-builder', 'captcha-checker', 'request-error',
  'lua-loader', 'swagger-generator', 'sse-emitter', 'configurator', 'replicator',
  'onvif/onvif-handler'
].map(utilPath => require(path.join(__dirname, './util/' + utilPath)))

// Routes
const [
  info, network, date_time, auth_users, login, certificate_api, extend_session, captcha,
  firmware_update, licence, serial, commands, controller_search, share_vpn, vpn, staff,
  cards, devices, access_points, access_profiles, events, schedules, directories,
  staff_properties, images, device_search, osdp_update, osdp, tt_export, error_codes,
  user_defined_notifications, access_points_automations, onvif, r3, tmp_access,
  access_confirmation, request_access, check_access, backup, license_plate_recognition,
  biometry, biometry_update, osdp_lines_backup
] = [
  'info', 'network', 'date_time', 'auth_users', 'login', 'certificate', 'extend_session',
  'captcha', 'firmware_update', 'licence', 'serial', 'commands', 'controller_search', 'share_vpn',
  'vpn', 'staff', 'cards', 'devices', 'access_points', 'access_profiles', 'events', 'schedules',
  'directories', 'staff_properties', 'images', 'device_search', 'osdp_update', 'osdp', 'tt_export',
  'error_codes', 'user_defined_notifications', 'access_points_automations', 'onvif', 'r3', 'tmp_access',
  'access_confirmation', 'request_access', 'check_access', 'backup', 'license_plate_recognition', 'biometry',
  'biometry_update', 'osdp_lines_backup'
].map(apiPath => require(path.join(__dirname, './routes/api/' + apiPath)))

const options = [
  ['s', 'swagger-path=ARG', 'path to swagger API definition folder', path.join(__dirname, './swagger/')],
  ['c', 'configure', 'generate swagger staff definition before server start'],
  ['h', 'help', 'display this help']
]
if (process.env.NODE_ENV === 'test') {
  options.push(['R', 'reporter'],['O', 'reporter-options'])
}
const opt = getopt.create(options).bindHelp().parseSystem()

const log = intel.getLogger('REST')
const app = express()
app.use(bodyParser.json({ limit: '20mb' }))

log.info(`Getting swagger definition from ${opt.options['swagger-path']}`)
SwaggerGenerator.basePath = opt.options['swagger-path']

// Digest for onvif
const onvifPassport = new passport.Passport()
onvifPassport.use(new DigestStrategy({ qop: 'auth', realm: 'strazh.rubezh' }, async (username, done) => {
  try {
    const user = await onvifHandler.getUser()
    if (user.login !== username) { return done(null, false) }
    if (user) { done(null, user, user.password) }
  } catch (err) {
    const message = `Error getting ONVIF user ${username}: ${err.message}`
    log.error(message)
    done(new Error(message), false)
  }
}))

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
  passport.use(new JwtStrategy({
    jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
    secretOrKey: CertBuilder.secret
  },async (jwtPayload, done) => {
    try {
      const user = await AuthUserModel.findById(jwtPayload.login)

      if (jwtPayload.exp*1000 < Date.now()) {
        log.warning(`Trying to login with expired token as ${jwtPayload.login}`)
        return done(new RequestError(401, `${jwtPayload.login} token expired`))
      }

      if (user) {
        return done(null, user)
      }

      const message = `Trying to log in as non-existant user ${jwtPayload.login}!`
      log.warning(message)
      done(new RequestError(401, message), false)
    } catch (err) {
      const message = `Error getting authorization user ${jwtPayload.login} from db: ${err.message}`
      log.error(message)
      return done(new Error(message), false)
    }
  }))
  passport.serializeUser((user, done) => done(null, user.login))
  passport.deserializeUser(async (login, done) => {
    try {
      const user = await AuthUserModel.findById(login)
      done(null, user)
    } catch (err) {
      done(err, false)
    }
  })

  // Generate swagger staff api specification
  if (opt.options.configure || (await SwaggerGenerator.checkNotExistsAndChanged()) || process.env.NODE_ENV === 'test') {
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

  app.use('/api/v1/firmware_update', AuthCheck.checkFunc, firmware_update)
  app.use('/api/v1/osdp_update', AuthCheck.checkFunc, osdp_update)
  app.use('/api/v1/licence', AuthCheck.checkFunc, licence)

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
    app.use('/api/v1/extend_session', AuthCheck.checkFunc, extend_session)
    app.use('/api/v1/cards', AuthCheck.checkFunc, cards)
    app.use('/api/v1/staff', AuthCheck.checkFunc, staff)
    app.use('/api/v1/devices', AuthCheck.checkFunc, devices)
    app.use('/api/v1/access_points', AuthCheck.checkFunc, access_points)
    app.use('/api/v1/access_profiles', AuthCheck.checkFunc, access_profiles)
    app.use('/api/v1/audit_events', AuthCheck.checkFunc, (req, _res, next) => { req.EventModel = AuditEventModel; next() }, events)
    app.use('/api/v1/access_events', AuthCheck.checkFunc, (req, _res, next) => { req.EventModel = AccessEventModel; next() }, events)
    app.use('/api/v1/notification_events/user_defined_notifications', AuthCheck.checkFunc, user_defined_notifications)
    app.use('/api/v1/notification_events/error_codes', AuthCheck.checkFunc, error_codes)
    app.use('/api/v1/notification_events', AuthCheck.checkFunc, (req, _res, next) => { req.EventModel = NotificationEventModel; next() }, events)
    app.use('/api/v1/schedules', AuthCheck.checkFunc, schedules)
    app.use('/api/v1/info', AuthCheck.checkFunc, info)
    app.use('/api/v1/directories', AuthCheck.checkFunc, directories)
    app.use('/api/v1/staff_properties', AuthCheck.checkFunc, staff_properties)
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
    app.use('/api/v1/tmp_access', AuthCheck.checkFunc, tmp_access),
    app.use('/api/v1/access_confirmation', AuthCheck.checkFunc, access_confirmation)
    app.use('/api/v1/request_access', AuthCheck.checkFunc, request_access)
    app.use('/api/v1/backup', AuthCheck.checkFunc, backup)
    app.use('/api/v1/license_plate_recognition', AuthCheck.checkFunc, license_plate_recognition)
    app.use('/api/v1/biometry', AuthCheck.checkFunc, biometry)
    app.use('/api/v1/biometry_update', AuthCheck.checkFunc, biometry_update)
    app.use('/api/v1/check_access', AuthCheck.checkFunc, check_access)
    app.use('/api/v1/osdp_lines_backup', AuthCheck.checkFunc, osdp_lines_backup)

    // SSE
    app.use('/sse', AuthCheck.checkFunc, (req, res) => sseEmitter.onConnection(req, res))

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

    process.on('UpdateCert', async () => {
      if (config.https) {
        try {
          log.info('Updating server certificate')
          const newCert = await CertBuilder.createCert(true)
          srv.setSecureContext(newCert)
        } catch (err) {
          log.warn(`Error rebuilding server certificate: ${err.message}`)
        }
      }
    })
  })
}

startServer().catch(err => { log.critical(`Server startup error: ${err.message}`) })

module.exports = app
