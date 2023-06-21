/**
 * Authorization user model module
 * @module nosql/auth-user
 * @see AuthUserModel
 * @see StaffModel
 */

const intel = require('intel')
const { redis_main } = require('config')
const crypto = require('crypto')
const Util = require('./util')
const LuaLoader = require('../util/lua-loader')
const RequestError = require('../util/request-error')
const replicator = require('../util/replicator')
const dbManager = require('../util/redis-manager')
const BasicModelImpl = require('./basic-model-impl')

const log = intel.getLogger('REST.MODEL.AUTH')
const db = dbManager.createConnection(redis_main, log)

function makeHash(password, salt) {
  const hash = crypto.createHmac('sha512', salt)
  hash.update(password)
  return hash.digest('hex')
}

/**
 * @class AuthUserModel represents authorization user
 * @alias AuthUserModel
 */
class AuthUserModel extends BasicModelImpl {
  /**
   * @typedef AuthUserModel.AuthParameters
   * @type {object}
   * @property {string}  login         - user login
   * @property {string}  password      - user password
   * @property {string}  user          - owner's UUID
   * @property {string}  role          - authorized user privileges role
   * @property {number} exp           - token life time (in minutes), by default 10 hours = DEFAULT_TOKEN_LIFETIME minutes
   */

  /**
   *
   * @type {number}
   * @readonly
   */
  static get DEFAULT_TOKEN_LIFETIME() { return 600 }

  /**
   * Db connection
   * @type {object}
   * @readonly
   */
  static get DB() { return db }

   /**
    * Model type
    * @type {String}
    * @readonly
    */
  static get TYPE() { return 'auth_users' }

  /**
   * Models list key in db
   * @type {string}
   * @readonly
   */
  static get LIST_KEY() { return 'auth_users_all' }

  /**
  * Models keys namespace in db
  * @type {string}
  * @readonly
  */
  static get DB_NAMESPACE() { return 'auth_user:' }

  /**
  * Model description
  * @type {string}
  * @readonly
  */
  static get MODEL_DESCRIPTION() { return 'authentication user' }

  /**
   * Model logger
   * @type {object}
   * @readonly
   */
  static get LOG() { return log }

  /**
   * Model creation redis script
   * @type {string}
   * @readonly
   */
  static get CREATE_SCRIPT() { return 'auth-user/create.lua' }

  /**
   * Model update redis script
   * @type {string}
   * @readonly
   */
  static get UPDATE_SCRIPT() { return 'auth-user/update.lua' }

  /**
   * Model deletion redis script
   * @type {string}
   * @readonly
   */
  static get DELETE_SCRIPT() { return 'auth-user/delete.lua' }

  /**
  * Model logger name
  * @type {string}
  * @readonly
  */
  static get LOGGER_NAME() { return 'AUTH_USER' }

  /**
  * Model name property
  * @type {string}
  * @readonly
  */
  static get AUDIT_NAME_PROP() { return 'login' }

  /**
   * Get model properties that are number
   * @type {string[]}
   * @readonly
   */
  static get NUMBER_PROPS() { return ['exp'] }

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
        db.evalsha(sha, 4, user.login, user.password, user.salt, user.exp, err => {
          if (err) { reject(new Error(`Error creating default authorization user ${user.login}: ${err}`)); return }
          resolve()
        })
      } else {
        reject(new Error(`'auth-user/create-default.lua' sha1 was not found`))
      }
    })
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
   * Find user and authorize it if found
   * @param  {string}  login    - user login
   * @param  {string}  password - password
   * @return {Promise<AuthUserModel>}          authorized user model instance or null
   */
  static async findAndAuth(login, password) {
    const user = await Util.readModel(db, `auth_user:${login}`, AuthUserModel, 'authorization user')
    if (!user) { return null }

    if(user.data_.user) {
      user.data_.staff = await Util.readModel(db, `staff:${user.data_.user}`, AuthUserModel, 'authorization staff')
      user.data_.staff = user.data_.staff.data_
    }

    if (makeHash(password, user.salt) !== user.password) {
      return null
    }

    delete user.data_.salt
    delete user.data_.password
    return user
  }

  static async writeCurrentUserLogin (login) {
    return await new Promise(resolve => {
      db.set('current_user_login', login, err => {
        if (err) { log.error(`Error writing current user: ${err}`) }
        resolve()
      })
    })
  }

  static async readCurrentUser () {
    const login = await new Promise (resolve => db.get('current_user_login',(err, res) => {
      if (err) { log.error(`Error reading current user ${err}`) }
      resolve(res)
    }))

    return await Util.readModel(db, `auth_user:${login}`, AuthUserModel, 'authorization user')
  }

  /**
   * Update existing authorization user with new parameters
   * @param  {AuthUserModel.AuthParameters} data - update
   * @param  {boolean}      skipCredentials
   * @return {Promise}      empty promise
   */
  static async updateById(data, skipCredentials = false) {
    const update = new AuthUserModel(data)
    if (update.password) {
      if (!skipCredentials) {
        const [, rev_id] = await Promise.all([update.makeCredentials(), AuthUserModel.readRevision(data.login)])
        update.data_.rev_id = Number.parseInt(rev_id, 10) + 1
      }
    } else {
      log.info(`Keeping same password for ${data.login}`)
      await new Promise((resolve, reject) => {
        db.hmget('auth_user:' + data.login, 'password', 'salt', 'rev_id', (err, res) => {
          if (err) { return reject(new Error(`Error getting password data from db: ${err}`)) }
          update.password = res[0]
          update.salt = res[1]
          update.data_.rev_id = Number.parseInt(res[2], 10) + 1

          if (!update.salt) { return reject(new RequestError(500, 'No salt for password present in DB')) }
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
   * Create new authorization user model instance
   * @param {AuthUserModel.AuthParameters} params - auth user params
   */
  constructor(params) {
    super(params)

    if (!this.data_.exp) {
        this.data_.exp = AuthUserModel.DEFAULT_TOKEN_LIFETIME;
    }
  }

  /** @type {string} */
  get id() { return this.data_.login }
  /** @type {string} */
  get login() { return this.data_.login }
  /** @type {string} */
  get password() { return this.data_.password }
  /** @type {string} */
  get salt() { return this.data_.salt }
  /** @type {string} */
  get role() { return this.data_.role }
  /** @type {number} */
  get exp() { return this.data_.exp }
  /** @type {string} */
  get user() { return this.data_.user }
  /** @type {string} */
  get disable_visitor_alerts() { return this.data_.disable_visitor_alerts }
  /** @type {number|string|undefined} */
  get rev_id() { return this.data_.rev_id }
  /** @type {object} */
  get staff() { return this.data_.staff || {} }
  /** @type {string} */
  get author_uuid() { // аналог get user()
    return this.data_.staff?.uuid || ''
  }
  // this.data_.staff? - проверка из-за того, что "Профиль входа" может быть без привязки "Сотрудника" и при логировании будет вылетать ошибка, что не позволить сделать запись в журнал
  /** @type {string} */
  get author_name() { return this.data_.staff?.name || this.data_.login }
  /** @type {string} */
  get author_second_name() { return this.data_.staff?.second_name || '' }
  /** @type {string} */
  get author_surname() { return this.data_.staff?.surname || '' }
  /** @type {string} */
  get author_full_name() { return (this.data_.staff?.name || this.data_.staff?.second_name || this.data_.staff?.surname) ? `${this.data_.staff?.surname} ${this.data_.staff?.name} ${this.data_.staff?.second_name}` : this.data_.login }
  /** @type {string} */
  get author_link() { return this.data_.staff?.uuid || this.data_.user || '' }
  /** @type {string} */
  get author_image() { return this.data_.staff?.image_hash || '' }
  /** @type {object} */
  get author_biometry() { return this.data_.staff?.biometry || {} }

  /** @type {string} */
  set id(value) { this.data_.login = value }
  /** @type {string} */
  set password(value) { this.data_.password = value }
  /** @type {string} */
  set salt(value) { this.data_.salt = value }

  onRead() {
    delete this.data_.salt
    delete this.data_.password
    return Promise.resolve()
  }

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
   * @param [skipCredentials=false]
   * @return {Promise}
   */
  async create(skipCredentials = false) {
    if (!skipCredentials) { await this.makeCredentials() }
    return super.create()
  }

  update(data, skipCredentials = false) {
    return this.constructor.updateById(data, skipCredentials)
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
