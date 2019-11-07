/**
 * Authorization user model module
 * @module nosql/auth-user
 * @see AuthUserModel
 * @see StaffModel
 */

const redis = require('redis')
const intel = require('intel')
const config = require('config')
const path = require('path')
const crypto = require('crypto')
const Util = require(path.join(__dirname, './util'))
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const RequestError = require(path.join(__dirname, '../util/request-error'))
const replicator = require(path.join(__dirname, '../util/replicator'))

const log = intel.getLogger('REST.MODEL.AUTH')
const db = redis.createClient(config.redis_main)
db.on('error', err => log.error(`Redis main db error: ${err}`))

// Sanely close redis connection
process.on('SkdClose', () => {
  db.quit()
})

function makeHash(password, salt) {
  const hash = crypto.createHmac('sha512', salt)
  hash.update(password)
  return hash.digest('hex')
}

/**
 * @class AuthUser represents authorization user
 * @alias AuthUser
 */
class AuthUserModel {

  /**
   * @typedef AuthModel.AuthParameters
   * @type {object}
   * @property {string} login     - user login
   * @property {string} password  - user password
   * @property {string} user      - owners's UUID
   * @property {string} role      - authorized user privileges role
   */

   /**
    * Audit events object type
    * @type {String}
    * @readonly
    */
  static get TYPE() { return 'auth_users' }

  /**
   * Models list key in db
   * @type {string}
   */
  static get LIST_KEY() { return 'auth_users_all' }

  /**
   * Creates default authorization user, if there are no users in db
   * @return {Promise} empty promise
   */
  static async createDefault() {
    const user = new AuthUserModel({ login: 'admin', password: 'abc12345', user: '',  role: 'admin' })
    await user.makeCredentials()

    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('auth-user/create-default.lua')
      if (sha) {
        db.evalsha(sha, 3, user.login, user.password, user.salt, err => {
          if (err) { reject(new Error(`Error creating default authorization user ${user.login}: ${err}`)); return }
          resolve()
        })
      } else {
        reject(new Error(`'auth-user/create-default.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Get all authentication users
   * @return {Promise<string[]>} - users logins list
   */
  static readAllIds() {
    return Util.readModelList(db, 'auth_users_all')
  }

  /**
   * Read all authorization user
   * @return {Promise<AuthUserModel[]>} - array of authorization users models instances
   */
  static async readAll() {
    const models = await Util.listModels(db, 'auth_users_all', 'auth_user:', AuthUserModel, 'authorization user')
    models.forEach(model => { delete model.data_.salt; delete model.data_.password })
    return models
  }

  /**
   * Read list of authentication users
   * @param  {number[]} logins - users logins list
   * @return {Promise<AuthUserModel[]>}       promise with read models array
   */
  static readList(logins) {
    return Util.readModels(db, logins.map(login => `auth_user:${login}`), AuthUserModel, 'device')
  }

  /**
   * Find authorization user by login
   * @param  {string}  login - user login
   * @return {Promise<AuthModel|null>}       promis with found auth user model instance or null
   */
  static async findById(login) {
    const model = await Util.readModel(db, `auth_user:${login}`, AuthUserModel, 'authorization user')

    if (!model) { return null }

    delete model.data_.salt
    delete model.data_.password

    return model
  }

  /**
   * Find user and authorize it if found
   * @param  {string}  login    - user login
   * @param  {string}  password - password
   * @return {Promise<AuthUserModel>}          authorized user model instance
   */
  static async findAndAuth(login, password) {
    const user = await Util.readModel(db, `auth_user:${login}`, AuthUserModel, 'authorization user')
    if (!user) { return null }

    if (makeHash(password, user.salt) !== user.password) {
      throw new RequestError(401, 'Authorization failed')
    }

    delete user.data_.salt
    delete user.data_.password
    return user
  }

  /**
   * Read image revision id from db
   * @param  {string} login - auth user login
   * @return {Promise<number>}      promise with revision id
   */
  static readRevision(login) {
    return new Promise((resolve, reject) => {
      db.hget('auth_user:' + login, 'rev_id', (err, res) => {
        if (err) { return reject(new Error(`Error getting revison id: ${err}`)) }
        if (res === null) { return resolve(0) }
        const revision = parseInt(res, 0)
        if (isNaN(revision)) { revision = 0 }
        resolve(revision)
      })
    })
  }

  /**
   * Update existing authorization user with new parameters
   * @param  {AuthUser.AuthParameters} data - update
   * @return {Promise}      empty promise
   */
  static async updateById(data) {
    const update = new AuthUserModel(data)
    if (update.password) {
      const [, rev_id] = await Promise.all([update.makeCredentials(), AuthUserModel.readRevision(data.login)])
      update.data_.rev_id = rev_id
    } else {
      await new Promise((resolve, reject) => {
        db.hmget('auth_user:' + data.login, 'password', 'salt', 'rev_id', (err, res) => {
          if (err) { return reject(new Error(`Error getting password data from db: ${err}`)) }
          update.password = res[0]
          update.salt = res[1]
          update.data_.rev_id = parseInt(res[2], 10) + 1
          resolve()
        })
      })
    }

    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('auth-user/update.lua')
      if (sha) {
        const rev_id = update.data_.rev_id
        const data = update.json()
        data.rev_id = rev_id
        const updateStr = JSON.stringify(data)
        db.evalsha(sha, 1, data.login, updateStr, (err, res) => {
          if (err) { reject(new Error(`Error updating authorization user ${data.login}: ${err}`)); return }
          if (!res) { reject(new RequestError(404, `User ${data.login} does not exist`)) }
          if (res !== 'ok') { reject(new RequestError(400, res)); return }

          replicator.replicate('auth-user/update.lua', [data.login], [updateStr])
            .catch(err => log.error(`Error replicating 'auth-user/update.lua': ${err.message}`))

          resolve()
        })
      } else {
        reject(new Error(`'auth-user/update.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Delete authorization user
   * @param  {string} login - user login
   * @return {Promise}       empty promise
   */
  static deleteById(login) {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('auth-user/delete.lua')
      if (sha) {
        db.evalsha(sha, 1, login, (err, res) => {
          if (err) { reject(new Error(`Error deleting authorization user ${login}: ${err}`)); return }
          if (!res) { reject(new RequestError(404, `User ${login} does not exist`)) }

          replicator.replicate('auth-user/delete.lua', [login], [])
            .catch(err => log.error(`Error replicating "${login}" with 'auth-user/delete.lua': ${err.message}`))
          resolve()

          AuthUserModel.createDefault().catch(err => log.error(`Error creating default user: ${err.message}`))
        })
      } else {
        reject(new Error(`'auth-user/delete.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Create new authorization user model instance
   * @param {AuthUser.AuthParameters} params - auth user params
   */
  constructor(params) {
    this.data_ = params
  }

  /** @type {string} */
  get login() { return this.data_.login }
  /** @type {string} */
  get password() { return this.data_.password }
  /** @type {string} */
  get salt() { return this.data_.salt }
  /** @type {string} */
  get role() { return this.data_.role }
  /** @type {string} */
  get user() { return this.data_.user }
  /** @type {number|string|undefined} */
  get rev_id() { return this.data_.rev_id }

  /** @type {string} */
  set password(value) { this.data_.password = value }
  /** @type {string} */
  set salt(value) { this.data_.salt = value }

  /**
   * Generate salt and password salted hash
   * @return {Promise} empty promise
   */
  makeCredentials() {
    return new Promise((resolve, reject) => {
      crypto.randomBytes(128, (err, buf) => {
        if (err) { reject(`Error creating crypto hash: ${err}`); return }

        this.salt = buf.toString('hex').slice(0, 256)
        this.password = makeHash(this.password, this.salt)

        resolve()
      })
    })
  }

  /**
   * Set authentication user data replication revision
   * @param {number|string} revision - authentication user revision
   * @returns {Promise} empty promise on success
   */
  setRevision(revision) {
    return new Promise((resolve, reject) => {
      db.hset('auth_user:' + this.login, 'rev_id', revision, err => {
        if (err) { return reject(new Error(`Error setting revision to auth user ${this.login}: ${err.message}`)) }
        resolve()
      })
    })
  }

  /**
   * Create new auth user record in db.
   * Rejects if user with same login already exists
   * @return {Promise} empty promise
   */
  async create(skipCreds = false) {
    if (!skipCreds) { await this.makeCredentials() }

    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('auth-user/create.lua')
      if (sha) {
        const dataStr = JSON.stringify(this.data_)
        db.evalsha(sha, 1, this.login, dataStr, (err, res) => {
          if (err) { reject(new Error(`Error creating authorization user ${this.login}: ${err}`)); return }
          if (!res) { reject(new RequestError(409, `User ${this.login} already exists`)) }

          if (res !== 'ok') {
            return reject(new RequestError(400, res))
          }

          replicator.replicate('auth-user/create.lua', [this.login], [dataStr])
            .catch(err => log.error(`Error replicating ${this.login} with 'auth-user/create.lua': ${err.message}`))

          resolve()
        })
      } else {
        reject(new Error(`'auth-user/create.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Get authorization user data as JSON object
   * @return {object} JSON user data representation
   */
  json() {
    delete this.data_.rev_id
    return this.data_
  }
}

replicator.on('authUserDeleted', () => {
  AuthUserModel.createDefault().catch(err => log.error(`Error creating default user on replication: ${err.message}`))
})

module.exports = AuthUserModel
