/**
 * User notification model
 * @module nosql/user-notification
 * @see UserNotificationModel
 * @see NotificationEventModel
 */

const intel = require('intel')
const config = require('config')
const path = require('path')
const Util = require(path.join(__dirname, './util'))
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const replicator = require(path.join(__dirname, '../util/replicator'))
const RequestError = require(path.join(__dirname, '../util/request-error'))
const dbManager = require(path.join(__dirname, '../util/redis-manager'))

const log = intel.getLogger('REST.MODEL.USER_NOTIFICATION')
const db = dbManager.createConnection(config.redis_main, log)

/**
 * @class UserNotificationModel represents user notification
 * @alias UserNotificationModel
 */
class UserNotificationModel {

  /**
   * @typedef UserNotificationModel.NotificationType
   * @type {string} - one of INFO, WARN, ALERT
   */

  /**
   * @typedef UserNotificationModel.UserNotificationParams
   * @type {object}
   * @property  {string} uuid                                                           - Notification uuid
   * @property  {UserNotificationModel.NotificationType} signal_up_notification_type    - type of notification generated on input subdevice signal up
   * @property  {UserNotificationModel.NotificationType} signal_down_notification_type  - type of notification generated on input subdevice signal down
   * @property  {number} error_code                                                     - generated notification event error code
   * @property  {string} reason                                                         - generated notification event reason
   * @property  {string[]} signal_input_devices                                         - input subdevices to listen to in format: <device_uuid>:<subdevice_address>
   */

  /**
   * Audit object type
   * @type {string}
   * @readonly
   */
  static get TYPE() { return 'notification_events/user_defined_notifications' }

  /**
   * Model list key in db
   * @type {string}
   */
  static get LIST_KEY() { return 'user_notifications_all' }

  /**
   * Get all user notifications UUIDs
   * @return {Promise<string[]>} - user notifications UUIDs list
   */
  static readAllIds() {
    return Util.readModelList(db, this.LIST_KEY)
  }

  /**
   * Read all user notifications from redis
   * @return {Promise<UserNotificationModel[]>} promise with array of model instances or error
   */
  static async readAll() {
    const notifications = await Util.listModels(db, this.LIST_KEY, `user_notification:`, UserNotificationModel, 'user notification')
    await Promise.all(notifications.map(notification => notification.readSubdevices()))
    return notifications
  }

  /**
   * Read list of user notifications
   * @param  {string[]} uuids - user notifications uuids list
   * @return {Promise<UserNotificationModel[]>}       promise with read models array
   */
  static async readList(uuids) {
    const notifications = await Util.readModels(db, uuids.map(uuid => `user_notification:${uuid}`), UserNotificationModel, 'user notification')
    await Promise.all(notifications.map(notification => notification.readSubdevices()))
    return notifications
  }

  /**
   * Find user notification by it's UUID
   * @param  {string} uuid
   * @returns {Promise<UserNotificationModel|null>} promise with instance of UserNotificationModel or error
   */
  static async findById(uuid) {
    const notification = await Util.readModel(db, `user_notification:${uuid}`, UserNotificationModel, 'user notification')
    if (!notification) { return null }
    await notification.readSubdevices()
    return notification
  }

  /**
   * Create new instace of UserNotificationModel
   * @param {UserNotificationModel.UserNotificationParams} data - raw use notification data
   */
  constructor(data) {
    this.data_ = data
    if (data.error_code) { this.data_.error_code = Number.parseInt(data.error_code, 10) }
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }
  /** @type {number|string|undefined} */
  get rev_id() { return this.data_.rev_id }
  /** @type {string} */
  get state_description() { return this.data_.state_description }

  /**
   * Read subdevices list
   * @return {Promise<string[]>} Array of attached subdevices ids array
   */
  readSubdevices() {
    return new Promise((resolve, reject) => {
      db.lrange(`user_notification:${this.uuid}:subdevices`, 0, -1, (err, res) => {
        if (err) { return reject(new Error(`Error reading subdevices from db: ${err}`)) }
        this.data_.signal_input_devices = res
        resolve()
      })
    })
  }

  /**
   * Set user notification data replication revision
   * @param {number|string} revision - user notification revision
   * @returns {Promise} empty promise on success
   */
  setRevision(revision) {
    return new Promise((resolve, reject) => {
      db.hset('user_notification:' + this.uuid, 'rev_id', revision, err => {
        if (err) { return reject(new Error(`Error setting revision to user notification ${this.uuid}: ${err.message}`)) }
        resolve()
      })
    })
  }

  /**
   * Create new user defined notification in db. If notification already exists, returns 409 error
   * @return {Promise} empty promise
   */
  create(skipReplication = false) {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('user-notification/create.lua')
      if (sha) {
        const dataStr = JSON.stringify(this.data_)
        db.evalsha(sha, 1, this.uuid, dataStr, (err, res) => {
          if (err) { reject(new Error(`Error creating user defined notification ${this.uuid}: ${err}`)); return }
          if (!res) { reject(new RequestError(409, `User notofication ${this.uuid} already exists`)); return }

          if (res !== 'ok') {
            return reject(new RequestError(400, res[1]))
          }

          if (!skipReplication) {
            replicator.replicate('user-notification/create.lua', [this.uuid], [dataStr])
              .catch(err => log.error(`Error replicating 'user-notification/create.lua': ${err.message}`))
          }
          resolve()
        })
      } else {
        reject(new Error(`'user-notification/create.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Update user notification parameters
   * @param {UserNotificationModel.UserNotificationParams} data - raw user notification parameters
   * @returns {Promise} empty promise or error
   */
  update(data) {
    data.rev_id = Number.parseInt(this.data_.rev_id, 10) + 1
    this.data_ = data

    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('user-notification/update.lua')
      if (sha) {
        db.evalsha(sha, 1, this.uuid, JSON.stringify(this.data_), (err, res) => {
          if (err) { reject(new Error(`Error recording user notification ${this.uuid}: ${err}`)); return }

          if (res !== 'ok') {
            return reject(new RequestError(400, res[1]))
          }

          replicator.replicate('user-notification/update.lua', [this.uuid], [JSON.stringify(this.data_)])
            .catch(err => log.error(`Data replication error: ${err.message}`))
          resolve()
        })
      } else {
        reject(new Error(`'user-notification/update.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Remove user notification data from data base
   * @return {Promise} empty promise or error
   */
  delete() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('user-notification/delete.lua')
      if (sha) {
        db.evalsha(sha, 1, this.uuid, (err, res) => {
          if (err) { reject(new Error(`Error deleting user notification ${this.uuid}: ${err}`)); return }
          if (res) {
            replicator.replicate('user-notification/delete.lua', [this.uuid], [])
              .catch(err => log.error(`Error replicating ${this.uuid} with 'user-notification/delete.lua': ${err.message}`))
            resolve()
          } else {
            reject(new RequestError(404, `Access profile ${this.uuid} does not exist exists`))
          }
        })
      } else {
        reject(new Error(`'user-notification/delete.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Get notification data as json object
   * @return {object} notification as JSON
   */
  json() {
    const ret = { ...this.data_ }
    delete ret.rev_id
    return ret
  }
}

module.exports = UserNotificationModel
