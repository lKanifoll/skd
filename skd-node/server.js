process.env.NODE_APP_INSTANCE = 'skd-node'

const express = require('express')
const intel = require('intel')
const path = require('path')
const swagger = require('swagger-express-middleware')
const config = require('config')
const swaggerUi = require('swagger-ui-express')
const yamljs = require('yamljs')
const request = require('request')
const fs = require('fs')
const https = require('https')
const http = require('http')
const getopt = require('node-getopt')

require('events').EventEmitter.defaultMaxListeners = 25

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

const AuditEventModel = require(path.join(__dirname, './nosql/audit-event'))
const AccessEventModel = require(path.join(__dirname, './nosql/access-event'))
const LuaLoader = require(path.join(__dirname, './util/lua-loader'))
const SwaggerGenerator = require(path.join(__dirname, './util/swagger-generator'))
const AuthUserModel = require(path.join(__dirname, './nosql/auth-user'))

const opt = getopt.create([
  ['s', 'swagger-path=ARG', 'path to swagger API definition folder', path.join(__dirname, './swagger/')],
  ['c', 'configure', 'generate swagger staff definition before server start'],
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
const log = intel.getLogger('REST')
const app = express()

log.info(`Getting swagger definition from ${opt.options['swagger-path']}`)
SwaggerGenerator.basePath = opt.options['swagger-path']

async function startServer() {
  if (opt.options.configure) {
    await SwaggerGenerator.generateStaff()
  }

  // Configure HTTPS
  const privateKey = fs.readFileSync(path.join(__dirname, 'cert/key.pem')).toString()
  const certificate = fs.readFileSync(path.join(__dirname, 'cert/cert.pem')).toString()

  const middleware = new swagger.Middleware(app)

  // Schedule events cleanup
  const eventCleaner = require(path.join(__dirname, 'util/event-cleaner'))
  eventCleaner.armCleanupTimer()

  // Init swagger
  middleware.init(path.join(opt.options['swagger-path'], 'swagger.yaml'), async () => {
    app.use(
      middleware.metadata(),
      middleware.CORS(),
      middleware.files(),
      middleware.parseRequest(),
      middleware.validateRequest(),
      middleware.files({ apiPath: '/api-docs' })
    )

    app.use(express.static(path.join(__dirname, 'public')))

    // Routings
    app.use('/api/v1/staff', staff)
    app.use('/api/v1/cards', cards)
    app.use('/api/v1/devices', devices)
    app.use('/api/v1/access_points', access_points)
    app.use('/api/v1/access_profiles', access_profiles)
    app.use('/api/v1/audit_events', (req, _res, next) => { req.EventModel = AuditEventModel; next() })
    app.use('/api/v1/audit_events', events)
    app.use('/api/v1/access_events', (req, _res, next) => { req.EventModel = AccessEventModel; next() })
    app.use('/api/v1/access_events', events)
    app.use('/api/v1/schedules', schedules)
    app.use('/api/v1/info', info),
    app.use('/api/v1/directories', directories)
    app.use('/api/v1/staff_properties', staff_properties)
    app.use('/api/v1/commands', commands),
    app.use('/api/v1/images', images),
    app.use('/api/v1/network', network),
    app.use('/api/v1/date_time', date_time)
    app.use('/api/v1/device_search', device_search)
    app.use('/api/v1/auth_users', auth_users)

    // Error handling
    app.use((err, _req, res, _next) => {
      if (!err.status) {
        err.status = 500
      }
      log.error(`Error with status ${err.status}: ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })

    // Load lua scripts to Redis
    try {
      const loaded = await LuaLoader.loadScripts(path.join(__dirname, './lua'))
      Object.keys(loaded).forEach(item => {
        log.debug(`${item} -> ${loaded[item]}`)
      })
    } catch (err) {
      log.error(`Error loading LUA scripts to Redis: ${err.message}`)
    }

    // Default auth user
    AuthUserModel.createDefault().catch(err => log.error(`Error creating default user: ${err.message}`))

    let srv
    let redirHttp
    let httpSrv
    if (config.https) {
      srv = https.createServer({ key: privateKey, cert: certificate }, app)
      redirHttp = express()
      redirHttp.get('*', (req, res) => { res.redirect('https://' + req.headers.host + req.url) })
      httpSrv = redirHttp.listen(8080)
    } else {
      srv = http.createServer(app)
    }

    srv.listen(config.port, () => {
      log.info(`Started server on port ${config.port}`)
      app.emit('SkdStarted', srv)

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
      eventCleaner.disarmCleanupTimer()
      process.emit('SkdClose')
      log.info(`Closing server`)
    })

    process.on('CloseSkd', () => {
      srv.close()
      if (redirHttp) {
        httpSrv.close()
      }
    })
  })
}

startServer().catch(err => { log.critical(`Server startup error: ${err.message}`) })

module.exports = app
