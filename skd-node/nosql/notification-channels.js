/**
 * Directory model module
 * @module nosql/directory
 * @see DirectoryModel
 */

const config = require('config')
const intel = require('intel')
//const RequestError = require(__dirname, '../util/request-error')
const BasicModelImpl = require('./basic-model-impl')
//const LuaLoader = require('../util/lua-loader')
//const replicator = require('../util/replicator')
const dbManager = require('../util/redis-manager')

const log = intel.getLogger('REST.MODEL.DIRECTORY')
const db = dbManager.createConnection(config.redis_main, log)

/**
 * @class DirectoryModel represents directory in database
 * @alias DirectoryModel
 */
class NotificationChannelsModel extends BasicModelImpl {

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
  static get TYPE() { return 'channels' }

  /**
   * Models list key in db
   * @type {string}
   */
  static get LIST_KEY() { return 'channels_all' }

  /**
   * Models keys namespace in db
   * @type {string}
   * @readonly
   */
  static get DB_NAMESPACE() { return 'channel:' }

  /**
   * Model description
   * @type {string}
   * @readonly
   */
  static get MODEL_DESCRIPTION() { return 'channels' }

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
  static get CREATE_SCRIPT() { return 'channels/create.lua' }

  /**
   * Model update redis script
   * @type {string}
   * @readonly
   */
  static get UPDATE_SCRIPT() { return 'channels/update.lua' }

  /**
   * Model deletion redis script
   * @type {string}
   * @readonly
   */
  static get DELETE_SCRIPT() { return 'channels/delete.lua' }

  /**
   * Model logger name
   * @type {string}
   * @readonly
   */
  static get LOGGER_NAME() { return 'CHANNELS' }

  /**
   * Model audit name name property
   * @type {string}
   * @readonly
   */
  static get AUDIT_NAME_PROP() { return 'channels' }

  /**
   * Create new model record in db.
   * Rejects if model with same id already exists
   * @return {Promise} empty promise
   */
  async create() {
    await super.create()
  }

   /**
   * Create new model record in db.
   * Rejects if model with same id already exists
   * @return {Promise} empty promise
   */
   async update(update) {
    await super.update(update)
  }

    /**
   * Create new model record in db.
   * Rejects if model with same id already exists
   * @return {Promise} empty promise
   */
   async delete() {
    await super.delete()
  }

  /**
   * Create new DirectoryModel instance from directory data
   * @param {DirectoryModel.DirParameters} data - directory data
   */
  constructor(data) {
    super(data)
  }

  /** @type {String} */
  get audit_name() {
    return `Канал оповещения ${this.name}`;
  }

  // Getters
  get name() { return this.data_.name }

  get type() { return this.data_.type }

  get controller() { return this.data_.controller }

  get botName() { return this.data_.botName }

  get token() { return this.data_.token }

  get id() { return this.data_.uuid }

  // Setters
  set name(value) { this.data_.name = value }

  set botName(value) { this.data_.botName = value }

  set controller(value) { this.data_.controller = value }

  set type(value) { this.data_.type = value }

  set token(value) { this.data_.token = value }
}

module.exports = NotificationChannelsModel
