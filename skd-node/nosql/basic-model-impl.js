/**
 * BasicModelImpl module
 * @module nosql/basic-model-impl
 * @see BasicModelImpl
 */

const Util = require('./util')
const LuaLoader = require('../util/lua-loader')
const RequestError = require('../util/request-error')
const replicator = require('../util/replicator')

/**
 * @class BasicModelImpl is basic Redis model implementation
 * @details Inheritor MAST reimplement static get methods: DB, TYPE, LIST_KEY,
 * DB_NAMESPACE, MODEL_DESCRIPTION, LOG, CREATE_SCRIPT, UPDATE_SCRIPT,
 * DELETE_SCRIPT, LOGGER_NAME
 * Inheritor MAY implement onModelRead method to make some processing after model
 * data has been read from db
 * @alias BasicModelImpl
 */
class BasicModelImpl {
  /**
   * Db connection
   * @type {object}
   * @readonly
   */
  static get DB() { return null }

  /**
   * Model type
   * @type {String}
   * @readonly
   */
 static get TYPE() { return '' }

 /**
  * Models list key in db
  * @type {string}
  * @readonly
  */
 static get LIST_KEY() { return '' }

 /**
 * Models keys namespace in db
 * @type {string}
 * @readonly
 */
 static get DB_NAMESPACE() { return '' }

 /**
 * Model description
 * @type {string}
 * @readonly
 */
 static get MODEL_DESCRIPTION() { return 'basic model' }

 /**
  * Model logger
  * @type {object}
  * @readonly
  */
 static get LOG() { return null }

 /**
  * Model creation redis script
  * @type {string}
  * @readonly
  */
 static get CREATE_SCRIPT() { return '' }

 /**
  * Model update redis script
  * @type {string}
  * @readonly
  */
 static get UPDATE_SCRIPT() { return '' }

 /**
  * Model deletion redis script
  * @type {string}
  * @readonly
  */
 static get DELETE_SCRIPT() { return '' }

 /**
 * Model logger name
 * @type {string}
 * @readonly
 */
 static get LOGGER_NAME() { return 'BASIC_MODEL_IMPL' }

 /**
 * Model audit name name property
 * @type {string}
 * @readonly
 */
 static get AUDIT_NAME_PROP() { return 'id' }

 /**
  * Get model properties that are number
  * @type {string[]}
  * @readonly
  */
 static get NUMBER_PROPS() { return [] }

  /**
   * Get all models ids list
   * @return {Promise<string[]>} - models ids list
   */
  static readAllIds() {
    return Util.readModelList(this.DB, this.LIST_KEY)
  }

  /**
   * Read all models
   * @return {Promise<BasicModelImpl[]>} - models instances
   */
  static async readAll() {
    const models = await Util.listModels(this.DB, this.LIST_KEY, this.DB_NAMESPACE, this, this.MODEL_DESCRIPTION)
    if (models.length && models[0].onRead) { await Promise.all(models.map(model => model.onRead())) }
    return models
  }

  /**
   * Read list of models
   * @param {number[]} ids - users logins list
   * @return {Promise<BasicModelImpl[]>}       promise with read models array
   */
  static async readList(ids) {
    const models = await Util.readModels(this.DB, ids.map(id => `${this.DB_NAMESPACE}${id}`), this, this.MODEL_DESCRIPTION)
    if (models.length && models[0].onRead) { await Promise.all(models.map(model => model.onRead())) }
    return models
  }

  /**
   * Read page of models
   * @param  {number}  id - page id
   * @param  {number}  size - page size
   * @return {Promise<BasicModelImpl[]>}      promise with read models array
   */
  static async readPage(id, size) {
    const models = await Util.readModelsPage(this.DB, id, size, this.LIST_KEY, this.DB_NAMESPACE, this, this.MODEL_DESCRIPTION)
    if (models.length && models[0].onRead) { await Promise.all(models.map(model => model.onRead())) }
    return models
  }

  /**
   * Find model by id
   * @param  {string|number} id - user login
   * @return {Promise<BasicModelImpl|null>}       promise with found model instance or null
   */
  static async findById(id) {
    const model = await Util.readModel(this.DB, `${this.DB_NAMESPACE}${id}`, this, this.MODEL_DESCRIPTION)
    if (model && model.onRead) { await model.onRead() }
    return model
  }

  /**
   * Exist test model by id
   * @param  {string|number} id - user login
   * @return {Promise<boolean>}       exist or not exist id for current model
   */
  static async exists(id) {
    return await Util.exists(this.DB, `${this.DB_NAMESPACE}${id}`, this, this.MODEL_DESCRIPTION)
  }

  /**
   * Find model by keys
   * @param  {string} foreignNamespace
   * @param  {array<string|number>} keys
   * @return {Promise<BasicModelImpl|null>}       promise with found model instance or null
   */
  static async findByForeignKeys(foreignNamespace, keys) {
    const models = await Util.readModelsByForeignKeys(this.DB, foreignNamespace, keys, this, this.MODEL_DESCRIPTION, this.DB_NAMESPACE)
    if (models && models.length && models[0].onRead) { await Promise.all(models.map(model => model.onRead())) }
    return models;
  }

  /**
   * Read model revision id from db
   * @param  {string|number} id - model id
   * @return {Promise<number>}      promise with revision id
   */
  static readRevision(id) {
    return new Promise((resolve, reject) => {
      this.DB.hget(this.DB_NAMESPACE + id, 'rev_id', (err, res) => {
        if (err) { return reject(new Error(`Error getting revision id: ${err}`)) }
        if (res === null) { return resolve(0) }
        let revision = Number.parseInt(res, 10)
        if (Number.isNaN(revision)) { revision = 0 }
        resolve(revision)
      })
    })
  }

  /**
   * Delete model
   * @param  {string|number} id   - model id
   * @param  {boolean} replicate  - enable replicate flag
   * @return {Promise}            empty promise
   */
  static deleteById(id, replicate = true) {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha(this.DELETE_SCRIPT)
      if (sha) {
        this.DB.evalsha(sha, 1, id, (err, res) => {
          if (err) { reject(new Error(`Error deleting ${this.MODEL_DESCRIPTION} ${id}: ${err}`)); return }
          if (!res) { reject(new RequestError(404, `${this.MODEL_DESCRIPTION} ${id} does not exist`)) }

          if (replicate) {
            replicator.replicate(this.DELETE_SCRIPT, [id], [])
              .catch(err => this.LOG.error(`Error replicating "${id}" with ${this.MODEL_DESCRIPTION}: ${err.message}`))
          }
          resolve()
        })
      } else {
        reject(new Error(`${this.MODEL_DESCRIPTION} sha1 was not found`))
      }
    })
  }

  /**
   * Create new instance of BasicModelImpl
   */
  constructor(params) {
    this.data_ = params
    this.constructor.NUMBER_PROPS.forEach(number => {
      if (number in this.data_) {
        this.data_[number] = Number.parseInt(this.data_[number], 10)
      }
    })
  }

  /** @type {string|number} */
  get id() { return this.data_.uuid }
  /** @type {string} */
  get uuid() { return this.data_.uuid }
  /** @type {number|string|undefined} */
  get rev_id() { return this.data_.rev_id }

  /** @type {string|number} */
  set id(value) {
    this.data_.uuid = value
  }
  /** @type {string} */
  set uuid(value) { this.data_.uuid = value }

  /**
   * Read model revision id from db
   * @return {Promise<number>}      promise with revision id
   */
  readRevision() {
    return new Promise((resolve, reject) => {
      this.constructor.DB.hget(this.constructor.DB_NAMESPACE + this.uuid, 'rev_id', (err, res) => {
        if (err) { return reject(new Error(`Error reading revision id: ${err}`)) }
        if (res === null) { return resolve(0) }
        let revision = Number.parseInt(res, 10)
        if (Number.isNaN(revision)) { revision = 0 }
        this.data_.rev_id = revision
        resolve()
      })
    })
  }

  /**
   * Set model replication revision
   * @param {number|string} revision - model revision
   * @returns {Promise} empty promise on success
   */
  setRevision(revision) {
    return new Promise((resolve, reject) => {
      this.constructor.DB.hset(this.constructor.DB_NAMESPACE + this.id, 'rev_id', revision, err => {
        if (err) { return reject(new Error(`Error setting revision to ${this.constructor.MODEL_DESCRIPTION} ${this.id}: ${err.message}`)) }
        this.data_.rev_id = revision
        resolve()
      })
    })
  }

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
          resolve()
        })
      } else {
        reject(new Error(`${this.constructor.MODEL_DESCRIPTION} sha1 was not found`))
      }
    })
  }

  /**
   * Get model data as JSON object
   * @return {object} JSON model data representation
   */
  json() {
    delete this.data_.rev_id
    return this.data_
  }
}

module.exports = BasicModelImpl
