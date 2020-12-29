/**
 * StaffBio model module
 * @module nosql/staff-bio
 * @see StaffBioModel
 */

const { redis_main } = require('config')
const intel = require('intel')
const path = require('path')
const BasicModelImpl = require(path.join(__dirname, './basic-model-impl'))
const StaffModel = require(path.join(__dirname, './staff'))
const dbManager = require(path.join(__dirname, '../util/redis-manager'))
const RequestError = require(path.join(__dirname, '../util/request-error'))
const log = intel.getLogger('REST.MODEL.STAFF_BIO')
const db = dbManager.createConnection(redis_main, log)

/**
 * @class StaffBioModel represents directory in database
 * @alias StaffBioModel
 */
class StaffBioModel extends BasicModelImpl {

  /**
   * @typedef StaffBioModel.Params
   * @type {Object}
   * @property {String} uuid - link to user uuid
   * @property {String} card_code - biometry card code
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
  static get TYPE() { return 'staff_bio' }

  /**
   * Models list key in db
   * @type {string}
   */
  static get LIST_KEY() { return 'staff_all' }

  /**
   * Models keys namespace in db
   * @type {string}
   * @readonly
   */
  static get DB_NAMESPACE() { return 'token:bio:' }

  /**
   * Model description
   * @type {string}
   * @readonly
   */
  static get MODEL_DESCRIPTION() { return 'staff_bio' }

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
  static get CREATE_SCRIPT() { return 'staff-bio/create.lua' }

  /**
   * Model update redis script
   * @type {string}
   * @readonly
   */
  static get UPDATE_SCRIPT() { return 'staff-bio/update.lua' }

  /**
   * Model deletion redis script
   * @type {string}
   * @readonly
   */
  static get DELETE_SCRIPT() { return 'staff-bio/delete.lua' }

  /**
   * Model logger name
   * @type {string}
   * @readonly
   */
  static get LOGGER_NAME() { return 'STAFF_BIO' }

  /**
   * Model audit name name property
   * @type {string}
   * @readonly
   */
  static get AUDIT_NAME_PROP() { return 'audit_name' }

  /**
   *
   * @param {string} user_uuid
   * @param {string} biometry_model
   */
  static async deleteSpecifyBio(user_uuid, biometry_model) {
    const model = await StaffBioModel.findById(user_uuid)
    if (model && model.data_) {
      delete model.data_[biometry_model]
      await model.update(model.json())
    } else {
      throw new RequestError(400, 'Bad user_uuid')
    }
  }

  /**
   *
   * @param {string} user_uuid
   * @param {string} card_code
   */
  static async addCardCode(user_uuid, card_code) {
    let model = await StaffBioModel.findById(user_uuid)
    if (!model) {
      model = new StaffBioModel( { uuid: user_uuid } )
      await model.create()
    }

    const staff = await StaffModel.findById(user_uuid)
    if (!staff) {
      throw new RequestError(400, 'Bad user_uuid')
    }

    const staffCards = staff.token_.data_.cards
    if (staffCards && staffCards.length > 0 && staffCards.map(String).indexOf(card_code) !== -1) {
      model.data_.card_code = card_code
      await model.update(model.json())
    } else {
      throw new RequestError(400, 'Card does not belong to this user')
    }
  }

  /**
   *
   * @param {string} user_uuid
   */
  static async deleteCardCode(user_uuid) {
    const model = await StaffBioModel.findById(user_uuid)
    if (model && model.data_) {
      delete model.data_.card_code
      await model.update(model.json())
    } else {
      throw new RequestError(400, 'Bad user_uuid')
    }
  }

  /** @type {String} */
  get audit_name() {
    return `Биометрия персонала ${super.uuid}`
  }
}

module.exports = StaffBioModel
