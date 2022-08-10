/**
 * Biometry model module
 * @module nosql/biometry
 * @see BiometryModel
 */

const config = require('config')
const intel = require('intel')
const path = require('path')
const BasicModelImpl = require(path.join(__dirname, './basic-model-impl'))
const dbManager = require(path.join(__dirname, '../util/redis-manager'))
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const RequestError = require(path.join(__dirname, '../util/request-error'))
const replicator = require(path.join(__dirname, '../util/replicator'))
const configurator = require(path.join(__dirname, '../util/configurator'))

const log = intel.getLogger('REST.MODEL.BIOMETRY')
const db = dbManager.createConnection(config.redis_main, log)

replicator.on('biometryListUpdated', () => {
  configurator.sendRequest({ type: 'RELOAD HAL BIOMETRY LIST' })
})

/**
 * @class BiometryModel represents directory in database
 * @alias BiometryModel
 */
class BiometryModel extends BasicModelImpl {

  /**
   * @typedef BiometryModel.Params
   * @type {Object}
   * @property {String} uuid                   - device UUID
   * @property {String} serial                 - serial number
   * @property {String} name                   - user defined device name
   * @property {String} model                  - device model
   * @property {String} ip                     - device ip address
   * @property {String} identification_method  - method to identify user
   * @property {String} subdevice              - device_UUID:subdevAddr
   */

  /**
   * Db connection
   * @type {object}
   * @readonly
   */
  static get DB() { return db }

  /**
   * Audit events object type
   * @type {string}
   * @readonly
   */
  static get TYPE() { return 'biometry' }

  /**
   * Models list key in db
   * @type {string}
   */
  static get LIST_KEY() { return 'biometry_all' }

  /**
   * Models keys namespace in db
   * @type {string}
   * @readonly
   */
  static get DB_NAMESPACE() { return 'biometry:' }

  /**
   * Model description
   * @type {string}
   * @readonly
   */
  static get MODEL_DESCRIPTION() { return 'biometry' }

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
  static get CREATE_SCRIPT() { return 'biometry/create.lua' }

  /**
   * Model update redis script
   * @type {string}
   * @readonly
   */
  static get UPDATE_SCRIPT() { return 'biometry/update.lua' }

  /**
   * Model deletion redis script
   * @type {string}
   * @readonly
   */
  static get DELETE_SCRIPT() { return 'biometry/delete.lua' }

  /**
   * Model logger name
   * @type {string}
   * @readonly
   */
  static get LOGGER_NAME() { return 'BIOMETRY' }

  /**
   * Model audit name name property
   * @type {string}
   * @readonly
   */
  static get AUDIT_NAME_PROP() { return 'audit_name' }

  static get MODELS() {
    return [
      { model: 'BioSmart 5M', description: 'Отпечатки пальцев' },
      { model: 'BioSmart Quasar', description: 'Распознавание лиц' },
      { model: 'BioSmart PV-WTC', description: 'Идентификация по рисунку вен' },
      { model: 'BioSmart WTC2', description: 'Отпечатки пальцев или RFID' },
      { model: 'BioSmart 4', description: 'Отпечатки пальцев или RFID' },
      { model: 'ZKTeco 3.x', description: 'Лицо, ладони, отпечатки в зависимости от модели' },
      { model: 'Hikvision ISAPI', description: 'Лицо, ладони, отпечатки в зависимости от модели' },
    ]
  }

  /**
   * Get devices with biometry readers
   * @returns {Promise<string[]>} - biometry devices UUIDs list
   */
  static async getBiometryDevices() {
    const ids = await this.readAllIds()
    const mBioDevices = {}

    const multi = db.multi()
    ids.forEach(id => multi.hget(`${this.DB_NAMESPACE}${id}`, 'subdevice', (err, res) => {
      if (!err && res) { mBioDevices[id] = res.split(':')[0] }
    }))

    await new Promise((resolve, reject) => {
      multi.exec(err => {
        if (err) { reject(new Error(`Error reading biometry subdevices: ${err.message}`)) }
        else { resolve() }
      })
    })

    return mBioDevices
  }

  /**
   * Get controllers with connected biometry readers
   * @async
   * @returns {Promise<string[]>} - controllers list
   */
  static async getBiometryControllers() {
    const mBioDevices = await this.getBiometryDevices()
    const devIds = Object.keys(mBioDevices).map(bio => mBioDevices[bio])
    if (!devIds.length) { return [] }

    const controllers = []
    const multi = db.multi()
    multi.select(config.redis_config.db)
    devIds.forEach(id => multi.hget(`device:${id}`, 'controller', (err, res) => { if (!err && res) { controllers.push(res) } }))
    multi.select(config.redis_main.db)

    await new Promise((resolve, reject) => {
      multi.exec(err => {
        if (err) { reject(new Error(`Error reading devices controllers: ${err.message}`)) }
        else { resolve() }
      })
    })

    return controllers
  }

  /**
   * Get biometry devices connected to specified controller
   * @param {string} controller - controller to find bio on
   * @returns {Promise<string[]>} - biometries list
   */
  static async getBiometriesByController(controller) {
    const mBioDevices = await this.getBiometryDevices()

    const multi = db.multi()
    multi.select(config.redis_config.db)
    const bios = Object.keys(mBioDevices)
    const ret = []
    for (const bio of bios) {
      const id = mBioDevices[bio]
      multi.hget(`device:${id}`, 'controller', (err, res) => { if (!err && res) { if (res === controller) { ret.push(bio) } } })
    }
    multi.select(config.redis_main.db)

    return new Promise((resolve, reject) => {
      multi.exec(err => {
        if (err) { reject(new Error(`Error reading devices controllers: ${err.message}`)) }
        else { resolve(ret) }
      })
    })
  }

  /**
   * Filter devices that does not attached to any controller
   * @param {string[]} devices - devices UUIDs list
   * @returns {string[]} unserved devices list
   */
  static async filterUnServed(devices) {
    const ret = []
    const multi = db.multi()

    devices.forEach(dev => {
      db.hget(`${this.DB_NAMESPACE}${dev}`, 'subdevice', (err, res) => {
        if (!err && !res) { ret.push(dev) }
      })
    })

    return new Promise((resolve, reject) => {
      multi.exec(err => {
        if (err) { reject(new Error(`Error reading biometry data from db: ${err}`)) }
        else { resolve(ret) }
      })
    })
  }

  /** @type {string} */
  get name() { return this.data_.name }
  /** @type {string} */
  get model() { return this.data_.model }
  /** @type {string} */
  get audit_name() { return `Биометрическое устройство "${this.name}"` }

  /**
   * Create new model record in db.
   * Rejects if model with same id already exists
   * @return {Promise} empty promise
   */
  create() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha(this.constructor.CREATE_SCRIPT)
      if (sha) {
        const dataStr = JSON.stringify(this.data_)
        this.constructor.DB.evalsha(sha, 1, this.id, dataStr, (err, res) => {
          if (err) { reject(new Error(`Error creating ${this.constructor.MODEL_DESCRIPTION} ${this.id}: ${err}`)); return }
          if (!res) { reject(new RequestError(409, `${this.constructor.MODEL_DESCRIPTION} ${this.id} already exists`)) }

          if (res !== 'ok') {
            return reject(new RequestError(400, res))
          }

          replicator.replicate(this.constructor.CREATE_SCRIPT, [this.id], [dataStr])
            .catch(err => this.constructor.log.error(`Error replicating ${this.id} with '${this.constructor.CREATE_SCRIPT}': ${err.message}`))

          replicator.onBiometryUpdate()
          resolve()
        })
      } else {
        reject(new Error(`'${this.constructor.CREATE_SCRIPT}' sha1 was not found`))
      }
    })
  }

  /**
   * Update model parameters
   * @param {object} data - raw model parameters
   * @returns {Promise} empty promise or error
   */
  update(data) {
    data.rev_id = Number.parseInt(this.data_.rev_id, 10) + 1
    this.data_ = data

    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha(this.constructor.UPDATE_SCRIPT)
      if (sha) {
        const dataStr = JSON.stringify(this.data_)
        this.constructor.DB.evalsha(sha, 1, this.id, dataStr, err => {
          if (err) { reject(new Error(`Error recording ${this.constructor.MODEL_DESCRIPTION} ${this.id}: ${err}`)); return }
          replicator.replicate(this.constructor.UPDATE_SCRIPT, [this.id], [dataStr])
            .catch(err => this.constructor.LOG.error(`Data replication error: ${err.message}`))
          replicator.onBiometryUpdate()
          resolve()
        })
      } else {
        reject(new Error(`'${this.constructor.UPDATE_SCRIPT}' sha1 was not found`))
      }
    })
  }

  /**
   * Delete model from db
   * @return {Promise} empty promise
   */
  delete() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha(this.constructor.DELETE_SCRIPT)
      if (sha) {
        this.constructor.DB.evalsha(sha, 1, this.id, (err, res) => {
          if (err) { reject(new Error(`Error deleting ${this.constructor.MODEL_DESCRIPTION} ${this.id}: ${err}`)); return }
          if (!res) { reject(new RequestError(404, `${this.constructor.MODEL_DESCRIPTION} ${this.id} does not exist`)) }

          replicator.replicate(this.constructor.DELETE_SCRIPT, [this.id], [])
            .catch(err => this.constructor.LOG.error(`Error replicating "${this.id}" with ${this.constructor.MODEL_DESCRIPTION}: ${err.message}`))
          replicator.onBiometryUpdate()
          resolve()
        })
      } else {
        reject(new Error(`${this.constructor.MODEL_DESCRIPTION} sha1 was not found`))
      }
    })
  }

  /**
   * Read device controller
   * @returns {Promise<string|null>} - bio device controller
   */
  getController() {
    const devId = this.data_.subdevice.split(':')[0]
    if (!devId) { return Promise.resolve(null) }

    let controller = null
    const multi = db.multi()
    multi.select(config.redis_config.db)
    multi.hget(`device:${devId}`, 'controller', (err, res) => { if (!err && res) { controller = res } })
    multi.select(config.redis_main.db)

    return new Promise((resolve, reject) => {
      multi.exec(err => {
        if (err) { reject(new Error(`Error reading bio device ${this.uuid} controllers: ${err.message}`)) }
        else { resolve(controller) }
      })
    })
  }
}

module.exports = BiometryModel
