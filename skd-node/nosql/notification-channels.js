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
const TelegramChannel = require('../util/channels/telegram')
const Basic = require('../util/channels/basic')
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

  static get CHUNK_SIZE() { return 50 }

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
    const { token, controller, type, id } = this
    const channel = new TelegramChannel({ token, controller, type, id })
    this.botName = (await channel.getBotName()).name
    Basic.channels.set(id, channel)

    await super.create()
  }

   /**
   * Create new model record in db.
   * Rejects if model with same id already exists
   * @return {Promise} empty promise
   */
   async update(update) {
    const channel = Basic.channels.get(this.id)
    const { token, controller } = update
    channel.update({ token, controller })
    update.botName = (await channel.getBotName()).name

    await super.update(update)
  }

    /**
   * Create new model record in db.
   * Rejects if model with same id already exists
   * @return {Promise} empty promise
   */
  async delete() {
    const channel = Basic.channels.get(this.id)
    channel.stopPolling()
    Basic.channels.delete(this.id)

    await super.delete()
  }

  static async init(){
    let id = 1
    for (;;) {
      const models = await this.readPage(id, this.CHUNK_SIZE)

      for (let i = 0; i < models.length ; i++) {
        const { token, controller, type, id, chats } = models[i]
        const channel = new TelegramChannel({ token, controller, type, id, chats })
        Basic.channels.set(id, channel)
      }

      if(!models.length) {
        break
      }
      id++
    }
  }

  async readChats(){
    return new Promise((resolve, reject) => {
      db.hgetall(`${this.constructor.DB_NAMESPACE}${this.id}:chats`, (err, res) => {
        if (err) {
          return reject(err)
        }
        resolve( new Map(res && Object.entries(res) || []))
       })
    })
  }

  async onRead(){
    this.chats = await this.readChats()
  }

  /**
   * Create new DirectoryModel instance from directory data
   * @param {DirectoryModel.DirParameters} data - directory data
   */
  constructor(data) {
    super(data)
    this.chats = new Map()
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

NotificationChannelsModel.init()

module.exports = NotificationChannelsModel
