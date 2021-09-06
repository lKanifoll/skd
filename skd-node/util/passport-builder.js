const { Passport } = require('passport')
const JwtStrategy = require('passport-jwt').Strategy
const DigestStrategy = require('passport-http').DigestStrategy
const ExtractJwt = require('passport-jwt').ExtractJwt
const path = require('path')
const CertBuilder = require(path.join(__dirname, './cert-builder'))
const AuthUserModel = require(path.join(__dirname, '../nosql/auth-user'))
const RequestError = require(path.join(__dirname, './request-error'))
const intel = require('intel')

const log = intel.getLogger('REST.PASSPORT')

class PassportBuilder {
  static buildMainPassport() {
    const mainPassport = new Passport()
    mainPassport.use(new JwtStrategy({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: CertBuilder.secret
    }, async (jwtPayload, done) => {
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
    mainPassport.serializeUser((user, done) => done(null, user.login))
    mainPassport.deserializeUser(async (login, done) => {
      try {
        const user = await AuthUserModel.findById(login)
        done(null, user)
      } catch (err) {
        done(err, false)
      }
    })

    return mainPassport
  }

  static buildOnvifPassport() {
    const onvifPassport = new Passport()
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

    return onvifPassport
  }
}

module.exports = PassportBuilder