/**
 * Directory model module
 * @module nosql/directory
 * @see DirectoryModel
 */

const config = require('config')
const intel = require('intel')
const path = require('path')
const RequestError = require(path.join(__dirname, '../util/request-error'))
const BasicModelImpl = require(path.join(__dirname, './basic-model-impl'))
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const replicator = require(path.join(__dirname, '../util/replicator'))
const dbManager = require(path.join(__dirname, '../util/redis-manager'))

const log = intel.getLogger('REST.MODEL.DIRECTORY')
const db = dbManager.createConnection(config.redis_main, log)

/**
 * @class DirectoryModel represents directory in database
 * @alias DirectoryModel
 */
class DirectoryModel extends BasicModelImpl {

  /**
   * @typedef DirectoryModel.DirParameters
   * @type {Object}
   * @property {String} name - directory name = uuid
   * @property {String} values_type - directory values type
   * @property {String[]} values - array of directory values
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
  static get TYPE() { return 'directories' }

  /**
   * Models list key in db
   * @type {string}
   */
  static get LIST_KEY() { return 'directories_all' }

  /**
   * Models keys namespace in db
   * @type {string}
   * @readonly
   */
  static get DB_NAMESPACE() { return 'directory:' }

  /**
   * Model description
   * @type {string}
   * @readonly
   */
  static get MODEL_DESCRIPTION() { return 'directory' }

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
  static get CREATE_SCRIPT() { return 'directory/create.lua' }

  /**
   * Model update redis script
   * @type {string}
   * @readonly
   */
  static get UPDATE_SCRIPT() { return 'directory/update.lua' }

  /**
   * Model deletion redis script
   * @type {string}
   * @readonly
   */
  static get DELETE_SCRIPT() { return 'directory/delete.lua' }

  /**
   * Model logger name
   * @type {string}
   * @readonly
   */
  static get LOGGER_NAME() { return 'DIRECTORY' }

  /**
   * Model audit name name property
   * @type {string}
   * @readonly
   */
  static get AUDIT_NAME_PROP() { return 'audit_name' }

  /**
   * Create new DirectoryModel instance from directory data
   * @param {DirectoryModel.DirParameters} data - directory data
   */
  constructor(data) {
    super(data)
    this.data_ = data

    if (this.data_.values && this.data_.value_type === 'integer') {
      this.data_.values = this.data_.values.map(value => Number.parseInt(value, 10))
    }
  }

  /** @type {String} */
  get audit_name() {
    return `Справочник ${this.name}`;
  }

  /** @type {String} */
  get name() { return this.data_.name }

  /** @type {String} */
  get value_type() { return this.data_.value_type }

  /** @type {String[]|Number[]} */
  get values() { return this.data_.values }

  /** @type {number|string|undefined} */
  get rev_id() { return this.data_.rev_id }

  /** @type {string|number} */
  get id() { return this.data_.name }
  /** @type {string} */
  get uuid() { return this.data_.name }

  /** @type {string|number} */
  set id(value) { this.data_.name = value }
  /** @type {string} */
  set uuid(value) { this.data_.name = value }

  /**
   * Create new directory. Throws error if directory with specified name already exists
   * @returns {Promise} empty promise if creation success
   */
  create(skipReplication = false) {
    if (this.value_type !== 'string' && this.values.find(value => Number.isNaN(value) || value == null) !== undefined) {
      return Promise.reject(new RequestError(400, `One or fiew values from directory ${this.name} are not numbers`))
    }

    return super.create(skipReplication);
  }

  /**
   * Update directory with new data
   * @param  {DirectoryModel.DirParameters} data - new data
   * @return {Promise}      empty promise
   */
  update(data) {
    if (this.value_type !== 'string' && this.values.find(value => Number.isNaN(value) || value == null) !== undefined) {
      return Promise.reject(new RequestError(400, `One or fiew values from directory "${this.name}" are not numbers`))
    }

    if (this.data_.value_type === 'integer') {
      this.data_.values = this.data_.values.map(value => Number.parseInt(value, 10))
    }

    const thisID = this.id
    data.rev_id = Number.parseInt(this.data_.rev_id, 10) + 1
    this.data_ = data

    return new Promise((resolve, reject) => {
      this.constructor.LOG.debug('thisID ' + thisID + ' ' + data.rev_id)

      const sha = LuaLoader.getScriptSha(this.constructor.UPDATE_SCRIPT)
      if (sha) {
        const dataStr = JSON.stringify(this.data_)
        this.constructor.DB.evalsha(sha, 1, thisID, dataStr, err => {
          if (err) { reject(new Error(`Error recording ${this.constructor.MODEL_DESCRIPTION} ${thisID}: ${err}`)); return }
          replicator.replicate(this.constructor.UPDATE_SCRIPT, [thisID], [dataStr])
              .catch(err => this.constructor.LOG.error(`Data replication error: ${err.message}`))
          resolve()
        })
      } else {
        reject(new Error(`'${this.constructor.UPDATE_SCRIPT}' sha1 was not found`))
      }
    })
  }

  /**
   * Read directory values from db
   * @return {Promise} empty promise
   */
  onRead() {
    return new Promise((resolve, reject) => {
      db.lrange(`directory_values:${this.name}`, 0, -1, (err, results) => {
        if (err) { reject(new Error(`Error reading directory ${this.name} values: ${err}`)); return }

        this.data_.values = results
        resolve()
      })
    })
  }
}

module.exports = DirectoryModel
