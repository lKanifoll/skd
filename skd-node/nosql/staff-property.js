/**
 * Staff property model
 * @module nosql/staff-property
 * @see module:nosql/staff-property
 * @see module:nosql/staff
 */

const intel = require('intel')
const config = require('config')
const redis = require('redis')
const path = require('path')
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const Util = require(path.join(__dirname, './util'))
const RequestError = require(path.join(__dirname, '../util/request-error'))
const replicator = require(path.join(__dirname, '../util/replicator'))

const log = intel.getLogger('REST.MODEL.STAFF-PROPERTIES')
const db = redis.createClient(config.redis_main)

db.on('error', err => { log.error(`Redis main db error: ${err}`) })

// Sanely close redis connections
process.on('SkdClose', () => {
  db.quit()
})

const defaultProperties = [
  {
    name: 'surname',
    type: 'string',
    display_name: 'Фамилия',
    required: true,
    default: true,
    show_in_search: true
  }, {
    name: 'name',
    type: 'string',
    display_name: 'Имя',
    required: true,
    default: true,
    show_in_search: true
  }, {
    name: 'second_name',
    type: 'string',
    display_name: 'Отчество',
    required: true,
    default: true,
    show_in_search: true
  }
]

/**
 * @class StaffPropertyModel represents staff property model
 * @alias StaffPropertyModel
 */
class StaffPropertyModel {

  /**
   * @typedef StaffPropertyModel.PropertyParameters
   * @type {Object}
   * @property {String} name               - property unique name
   * @property {String} display_name       - human readable name to show in UI
   * @property {String} type               - property values type, can be 'string', 'integer' or 'directory_entry'
   * @property {Boolean} required          - flag that shows if this is required parameter
   * @property {String} [value_directory]  - if type is 'directory_entry', this property holds corresponding directory name
   */

  /**
   * Default staff properties that are always present
   * @type {StaffPropertyModel[]}
   */
  static get DEFAULT_PROPERTIES() { return defaultProperties.map(prop => new StaffPropertyModel(prop)) }

  /**
   * Audit object type
   * @type {string}
   * @readonly
   */
  static get TYPE() {
    return 'staff_properties'
  }

  /**
   * Models list key in db
   * @type {string}
   */
  static get LIST_KEY() { return 'staff_propeties_all' }

  /**
   * Get all staff properties UUIDs
   * @return {Promise<string[]>} - staff properties UUIDs list
   */
  static readAllIds() {
    return Util.readModelList(db, 'staff_properties_all')
  }

  /**
   * Read all staff properties from db
   * @return {Promise<StaffPropertyModel[]>} promise with array of StaffPropertyModel instances
   */
  static async readAll() {
    const props = await Util.listModels(db, 'staff_properties_all', 'staff_property:', StaffPropertyModel, 'staff property')
    return this.DEFAULT_PROPERTIES.concat(props)
  }

  /**
   * Read list of staff properties
   * @param  {string[]} names - staff properties names list
   * @return {Promise<StaffPropertyModel[]>}       promise with read models array
   */
  static readList(names) {
    return Util.readModels(db, names.map(name => `staff_property:${name}`), StaffPropertyModel, 'staff property')
  }

  /**
   * Find by name and read from db staff property
   * @param  {String} name - property name
   * @return {Promise<StaffPropertyModel|null>}      promise with StaffPropertyModel instance or null
   */
  static findByName(name) {
    const prop = this.DEFAULT_PROPERTIES.find(item => item.name === name)
    if (prop) {
      return Promise.resolve(prop)
    } else {
      return Util.readModel(db, `staff_property:${name}`, StaffPropertyModel, 'staff property')
    }
  }

  /**
   * Check if any of props are in default properties
   * @param  {StaffPropertyModel.PropertyParameters[]}  props - array of properties to check
   * @return {Boolean}       true/false
   */
  static isDefault(props) {
    for (let prop of props) {
      if (this.DEFAULT_PROPERTIES.find(def => def.name === prop.name) !== undefined) {
        return true
      }
    }

    return false
  }

  /**
   * Create properties from data, returns error if any of supplied properties
   * already exist
   * @param  {StaffPropertyModel.PropertyParameters} props - array of properties params to create
   * @return {Promise}       empty promise
   */
  static createProperties(props) {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('staff-properties/create.lua')
      const names = props.map(prop => prop.name)
      if (sha) {
        const namesStr = JSON.stringify(names)
        const propsStr = JSON.stringify(props)
        db.evalsha(sha, 1, namesStr, propsStr, (err, res) => {
          if (err) { reject(new Error(`Error creating staff properties ${propsStr}: ${err}`)); return }
          if (!res) { reject(new RequestError(409, `One or few properties already exist`)); return }

          replicator.replicate('staff-properties/create.lua', [namesStr], [propsStr])
            .catch(err => log.error(`Error replicating 'staff-properties/create.lua': ${err.message}`))
          resolve()
        })
      } else {
        reject(new Error(`'staff-properties/create.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Create new StaffPropertyModel instance
   * @param {StaffPropertyModel.PropertyParameters} data - property parameters
   */
  constructor(data) {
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
  get name() { return this.data_.name }

  /** @type {Boolean} */
  get required() { return this.data_.required }

  /** @type {String} */
  get type() { return this.data_.type }

  /** @type {number|string|undefined} */
  get rev_id() { return this.data_.rev_id }

  /** @type {string|undefined} */
  get value_directory() { return this.data_.value_directory }

  /** @type {String} */
  set type(value) { return this.data_.type = value }

  /**
   * Create staff property in db
   * @return {Promise} empty promise on success
   */
  create() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('staff-properties/create.lua')
      const props = [this.json()]
      const names = props.map(prop => prop.name)
      if (sha) {
        const namesStr = JSON.stringify(names)
        const propsStr = JSON.stringify(props)
        db.evalsha(sha, 1, namesStr, propsStr, (err, res) => {
          if (err) { reject(new Error(`Error creating staff properties ${propsStr}: ${err}`)); return }
          if (!res) { reject(new RequestError(409, `One or few properties already exist`)); return }

          resolve()
        })
      } else {
        reject(new Error(`'staff-properties/create.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Set data replication revision
   * @param {number|string} revision - staff property revision
   * @returns {Promise} empty promise on success
   */
  setRevision(revision) {
    return new Promise((resolve, reject) => {
      db.hset('staff_property:' + this.name, 'rev_id', revision, err => {
        if (err) { return reject(new Error(`Error setting revision to staff property ${this.name}: ${err.message}`)) }
        resolve()
      })
    })
  }

  /**
   * Delete property
   * @return {Promise} empty promise
   */
  delete() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('staff-properties/delete.lua')
      if (sha) {
        db.evalsha(sha, 1, this.name, (err, res) => {
          if (err) { reject(new Error(`Error deleting staff property "${this.name}": ${err}`)); return }
          if (!res) { reject(new RequestError(404, `Property "${this.name}" does not exist`)); return }

          replicator.replicate('staff-properties/delete.lua', [this.name], [])
            .catch(err => log.error(`Error replicating 'staff-properties/delete.lua': ${err.message}`))
          resolve()
        })
      } else {
        reject(new Error(`'staff-properties/delete.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Update property with new parameters
   * @param  {StaffPropertyModel.parameters} data - new parameters
   * @return {Promise}      empty promise
   */
  update(data) {
    if (this.constructor.DEFAULT_PROPERTIES.find(prop => prop.name === data.name) !== undefined) {
      return Promise.reject(new RequestError(409, `Staff property "${data.name}": already exist`))
    }

    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('staff-properties/update.lua')
      if (sha) {
        data.rev_id = parseInt(this.data_.rev_id, 10) + 1
        const dataStr = JSON.stringify(data)
        db.evalsha(sha, 1, this.name, dataStr, (err, res) => {
          if (err) { reject(new Error(`Error updating staff property "${this.name}": ${err}`)); return }
          if (!res) { reject(new RequestError(404, `Property "${this.name}" does not exist`)); return }

          if (res === 'ok') {
            this.data_ = data
            replicator.replicate('staff-properties/update.lua', [this.name], [dataStr])
              .catch(err => log.error(`Error replicating 'staff-properties/update.lua': ${err.message}`))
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

  /**
   * Get StaffPropertyModel parameters as JSON object
   * @return {Object} StaffPropertyModel as JSON object
   */
  json() {
    delete this.data_.rev_id
    return this.data_
  }
}

module.exports = StaffPropertyModel
