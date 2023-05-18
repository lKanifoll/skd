/**
 * User property model
 * @module nosql/staff-property
 * @see module:nosql/user-property
 * @see module:nosql/user
 */

const intel = require('intel')
const config = require('config')
const path = require('path')
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const Util = require(path.join(__dirname, './util'))
const RequestError = require(path.join(__dirname, '../util/request-error'))
const BasicModelImpl = require(path.join(__dirname, './basic-model-impl'))
const replicator = require(path.join(__dirname, '../util/replicator'))
const dbManager = require(path.join(__dirname, '../util/redis-manager'))

const log = intel.getLogger('REST.MODEL.STAFF-PROPERTIES')
const db = dbManager.createConnection(config.redis_main, log)

/**
 * @class UserPropertyModel represents staff property model
 * @alias UserPropertyModel
 */
class UserPropertyModel extends BasicModelImpl {

  /**
   * @typedef UserPropertyModel.PropertyParameters
   * @type {Object}
   * @property {String} name               - property unique name
   * @property {String} display_name       - human readable name to show in UI
   * @property {String} type               - property values type, can be 'string', 'integer' or 'directory_entry'
   * @property {Boolean} required          - flag that shows if this is required parameter
   * @property {String} [value_directory]  - if type is 'directory_entry', this property holds corresponding directory name
   */

  /**
   * Default staff properties that are always present
   * @type {UserPropertyModel[]}
   */
  static get DEFAULT_PROPERTIES() { return this.defaultProperties.map(prop => new this(prop)) }

  /**
   * Db connection
   * @type {object}
   * @readonly
   */
  static get DB() { return db }

  /**
   * Audit object type
   * @type {string}
   * @readonly
   */
  static get TYPE() {
    return `${this.USER_TYPE}_properties`
  }

  /**
   * Models list key in db
   * @type {string}
   */
  static get LIST_KEY() { return `${this.USER_TYPE}_properties_all` }

  /**
   * Model creation redis script
   * @type {string}
   * @readonly
   */
  static get CREATE_SCRIPT() { return 'staff-properties/create.lua' }

  /**
   * Model update redis script
   * @type {string}
   * @readonly
   */
  static get UPDATE_SCRIPT() { return 'staff-properties/update.lua' }

  /**
   * Read all staff properties from db
   * @return {Promise<UserPropertyModel[]>} promise with array of UserPropertyModel instances
   */
  static async readAll() {
    const props = await Util.listModels(db, `${this.USER_TYPE}_properties_all`, `${this.USER_TYPE}_property:`, this, 'staff property')
    return this.DEFAULT_PROPERTIES.concat(props)
  }

  /**
   * Model deletion redis script
   * @type {string}
   * @readonly
   */
  static get DELETE_SCRIPT() { return 'staff-properties/delete.lua' }

  /**
   * Read list of staff properties
   * @param  {string[]} names - staff properties names list
   * @return {Promise<UserPropertyModel[]>}       promise with read models array
   */
  static readList(names) {
    return Util.readModels(db, names.map(name => `${this.USER_TYPE}_property:${name}`), this, `${this.USER_TYPE} property`)
  }

  /**
   * Model logger name
   * @type {string}
   * @readonly
   */
  static get LOGGER_NAME() { return 'STAFF_PROPERTY' }

  /**
   * Find by name and read from db staff property
   * @param  {String} name - property name
   * @return {Promise<UserPropertyModel|null>}      promise with UserPropertyModel instance or null
   */
  static findById(name) {
    const prop = this.DEFAULT_PROPERTIES.find(item => item.name === name)
    if (prop) {
      return Promise.resolve(prop)
    } else {
      return Util.readModel(db, `${this.USER_TYPE}_property:${name}`, this, 'staff property')
    }
  }

  /**
   * Model audit name name property
   * @type {string}
   * @readonly
   */
  static get AUDIT_NAME_PROP() { return 'audit_name' }

  /**
   * Check if any of props are in default properties
   * @param  {UserPropertyModel.PropertyParameters[]}  props - array of properties to check
   * @return {Boolean}       true/false
   */
  static isDefault(props) {
    for (const prop of props) {
      if (this.DEFAULT_PROPERTIES.find(def => def.name === prop.name) !== undefined) {
        return true
      }
    }

    return false
  }

  /**
   * Create properties from data, returns error if any of supplied properties
   * already exist
   * @param  {UserPropertyModel.PropertyParameters} props - array of properties params to create
   * @return {Promise}       empty promise
   */
  static createProperties(props) {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('staff-properties/create.lua')
      const names = props.map(prop => prop.name)
      if (sha) {
        const namesStr = JSON.stringify(names)
        const propsStr = JSON.stringify(props)
        db.evalsha(sha, 2, namesStr, this.USER_TYPE, propsStr, (err, res) => {
          if (err) { reject(new Error(`Error creating staff properties ${propsStr}: ${err}`)); return }
          if (!res) { reject(new RequestError(409, `One or few properties already exist`)); return }

          replicator.replicate('staff-properties/create.lua', [namesStr, this.USER_TYPE], [propsStr])
            .catch(err => log.error(`Error replicating 'staff-properties/create.lua': ${err.message}`))
          resolve()
        })
      } else {
        reject(new Error(`'staff-properties/create.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Create new UserPropertyModel instance
   * @param {UserPropertyModel.PropertyParameters} data - property parameters
   */
  constructor(data) {
    super(data)
    this.data_ = data
    if (this.data_.required) {
      if (this.data_.required === '1') { this.data_.required = true }
      else if (this.data_.required === '0') { this.data_.required = false }
    }
    if (this.data_.show_in_search) {
      if (this.data_.show_in_search === '1') { this.data_.show_in_search = true }
      else if (this.data_.show_in_search === '0') { this.data_.show_in_search = false }
    }
  }

  /** @type {String} */
  get audit_name() {
    return `Поле персонала ${this.display_name ? this.display_name : this.name}`;
  }

  /** @type {String} */
  get name() { return this.data_.name }

  /** @type {String} */
  get display_name() { return this.data_.display_name }

  /** @type {Boolean} */
  get required() { return this.data_.required }

  /** @type {String} */
  get type() { return this.data_.type }

  /** @type {number|string|undefined} */
  get rev_id() { return this.data_.rev_id }

  /** @type {string|undefined} */
  get value_directory() { return this.data_.value_directory }

  /** @type {String} */
  set type(value) { this.data_.type = value }

  /** @type {string|number} */
  get id() { return this.data_.name }

  /** @type {string} */
  get uuid() { return this.data_.name }

  /** @type {string|number} */
  set id(value) { this.data_.name = value }

  /** @type {string} */
  set uuid(value) { this.data_.name = value }

  // /**
  //  * Create user property in db
  //  * @return {Promise} empty promise on success
  //  */
  // create() {
  //   return new Promise((resolve, reject) => {
  //     const sha = LuaLoader.getScriptSha(this.constructor.CREATE_SCRIPT)
  //     const props = [this.json()]
  //     const names = props.map(prop => prop.name)
  //     if (sha) {
  //       const namesStr = JSON.stringify(names)
  //       const propsStr = JSON.stringify(props)
  //       this.constructor.DB.evalsha(sha, 2, namesStr, this.USER_TYPE, propsStr, (err, res) => {
  //         if (err) { reject(new Error(`Error creating ${this.constructor.MODEL_DESCRIPTION} ${this.id}: ${err}`)); return }
  //         if (!res) { reject(new RequestError(409, `${this.constructor.MODEL_DESCRIPTION} ${this.id} already exists`)) }

  //         resolve()
  //       })
  //     } else {
  //       reject(new Error(`'${this.constructor.CREATE_SCRIPT}' sha1 was not found`))
  //     }
  //   })
  // }

  /**
   * Delete user from db
   * @return {Promise} empty promise
   */
  delete() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha(this.constructor.DELETE_SCRIPT)
      if (sha) {
        this.constructor.DB.evalsha(sha, 2, this.id, this.constructor.USER_TYPE , (err, res) => {
          if (err) { reject(new Error(`Error deleting ${this.constructor.MODEL_DESCRIPTION} ${this.id}: ${err}`)); return }
          if (!res) { reject(new RequestError(404, `${this.constructor.MODEL_DESCRIPTION} ${this.id} does not exist`)) }

          replicator.replicate(this.constructor.DELETE_SCRIPT, [this.id, this.USER_TYPE], [])
            .catch(err => this.constructor.LOG.error(`Error replicating "${this.id}" with ${this.constructor.MODEL_DESCRIPTION}: ${err.message}`))
          resolve()
        })
      } else {
        reject(new Error(`${this.constructor.MODEL_DESCRIPTION} sha1 was not found`))
      }
    })
  }

  /**
   * Update property with new parameters
   * @param  {UserPropertyModel.parameters} data - new parameters
   * @return {Promise}      empty promise
   */
  update(data) {
    if (this.constructor.DEFAULT_PROPERTIES.find(prop => prop.name === data.name) !== undefined) {
      return Promise.reject(new RequestError(409, `Staff property "${data.name}": already exist`))
    }

    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha(this.constructor.UPDATE_SCRIPT)
      if (sha) {
        data.rev_id = Number.parseInt(this.data_.rev_id, 10) + 1

        const dataStr = JSON.stringify(data)
        this.constructor.DB.evalsha(sha, 2, this.id, this.constructor.USER_TYPE, dataStr, (err, res) => {
          if (err) { reject(new Error(`Error recording ${this.constructor.MODEL_DESCRIPTION} ${this.id}: ${err}`)); return }
          if (!res) { reject(new RequestError(404, `Property "${this.id}" does not exist`)); return }

          if (res === 'ok') {
            this.data_ = data
            replicator.replicate('staff-properties/update.lua', [this.id, this.USER_TYPE], [dataStr])
                .catch(err => this.constructor.LOG.error(`Data replication error: ${err.message}`))
            resolve()
          } else {
            reject(new RequestError(409, res[1]))
          }

        })
      } else {
        reject(new Error(`'staff-properties/update.lua' sha1 was not found`))
      }
    })
  }
}

module.exports = UserPropertyModel
