/**
 * Access points automation module
 * @module nosql/access-points-automation
 * @see module:nosql/access-points-automation
 * @see AccessPointsAutomationModel
 * @see AccessPointModel
 * @see DeviceModel
 * @see BasicModelImpl
 */

const intel = require('intel')
const config = require('config')
const path = require('path')
const dbManager = require(path.join(__dirname, '../util/redis-manager'))
const BasicModelImpl = require(path.join(__dirname, './basic-model-impl'))

const log = intel.getLogger('REST.MODEL.ACCESS_POINTS_AUTOMATION')
const db = dbManager.createConnection(config.redis_main, log)

/**
 * @class AccessPointsAutomationModel implements access points automation
 * @extends BasicModelImpl
 * @alias AccessPointsAutomationModel
 * @see AccessPointModel
 * @see DeviceModel
 * @see BasicModelImpl
 */
class AccessPointsAutomationModel extends BasicModelImpl {

  /**
   * @typedef AccessPointsAutomationParameters
   * @type {object}
   * @property {string} uuid
   * @property {string} name
   * @property {string[]} access_points           - access points which state will be changed on triggering
   * @property {string} access_points_state       - state to set access points to on automation triggerred
   * @property {string} [sensor]                  - sensor to trigger automation in format: <device_UUID>:<subdevice_address>
   * @property {string} [code]                    - code to activate automation
   * @property {string} [sensor_type]             - sensort type: NC or NO (if not specified - assumed NC)
   * @property {string} [state_return_timout_sec] - timeout to return access points to initial state
   */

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
  static get TYPE() { return 'access_points_automations' }

  /**
   * Models list key in db
   * @type {string}
   * @readonly
   */
  static get LIST_KEY() { return 'access_points_automations_all' }

  /**
  * Models keys namespace in db
  * @type {string}
  * @readonly
  */
  static get DB_NAMESPACE() { return 'access_points_automation:' }

  /**
  * Model description
  * @type {string}
  * @readonly
  */
  static get MODEL_DESCRIPTION() { return 'access points automation' }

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
  static get CREATE_SCRIPT() { return 'access-points-automation/create.lua' }

  /**
   * Model update redis script
   * @type {string}
   * @readonly
   */
  static get UPDATE_SCRIPT() { return 'access-points-automation/update.lua' }

  /**
   * Model deletion redis script
   * @type {string}
   * @readonly
   */
  static get DELETE_SCRIPT() { return 'access-points-automation/delete.lua' }

  /**
  * Model logger name
  * @type {string}
  * @readonly
  */
  static get LOGGER_NAME() { return 'ACCESS_POINTS_AUTOMATION' }

  /**
  * Model name property
  * @type {string}
  * @readonly
  */
  static get AUDIT_NAME_PROP() { return 'audit_name' }

  /**
   * Get model properties that are number
   * @type {string[]}
   * @readonly
   */
  static get NUMBER_PROPS() { return [] }

  /**
   * Create new instance of AccessPointsAutomationModel
   * @param {AccessPointsAutomationModel.AccessPointsAutomationParameters} data - raw data
   */
  constructor(data) {
    super(data)
    this.data_ = data

    this.data_.sensor_type = data.sensor_type || 'NC'
    if (typeof this.data_.return_to_initial_state === 'string') {
      this.data_.return_to_initial_state = this.data_.return_to_initial_state == '1'
    }

    if (this.data_.sensor_line_control !== undefined) {
      this.data_.sensor_line_control = !!this.data_.sensor_line_control
    }

    if (this.data_.state_return_timout_sec && typeof this.data_.state_return_timout_sec !== 'number') {
      this.data_.state_return_timout_sec = Number.parseInt(this.data_.state_return_timout_sec, 10)
      if (Number.isNaN(this.data_.state_return_timout_sec) || this.data_.state_return_timout_sec < 5) {
        delete this.data_.state_return_timout_sec
      }
    }

    if (this.data_.code) { this.data_.code = Number.parseInt(this.data_.code, 10) }
  }

  /** @type {string} **/
  get uuid() { return this.data_.uuid }
  /** @type {string} **/
  get name() { return this.data_.name || '' }
  /** @type {string} **/
  get audit_name() { return 'Автоматизация ' + (this.name || this.id) }

  onRead() {
    return this.readAccessPoints()
  }

  /**
   * Read automation access points list
   * @return {Promise} empty promise
   */
  readAccessPoints() {
    return new Promise((resolve, reject) => {
      db.lrange('access_points_automation_points:' + this.uuid, 0, -1, (err, res) => {
        if (err) { return reject(new Error(`Error reading access points list from db: ${err}`)) }
        this.data_.access_points = res
        resolve()
      })
    })
  }

  /**
   * Get AccessPointsAutomationModel as JSON object
   * @return {object} AccessPointsAutomationModel as JSON object
   */
  json() {
    const ret = { ...this.data_ }
    delete ret.rev_id
    return ret
  }
}

module.exports = AccessPointsAutomationModel
