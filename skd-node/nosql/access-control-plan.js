/**
 * AccessControlPlan model module
 * @module nosql/access-control-plan
 * @see AccessControlPlan
 */

const config = require('config')
const intel = require('intel')
const path = require('path')

const BasicModelImpl = require(path.join(__dirname, './basic-model-impl'))
const dbManager = require(path.join(__dirname, '../util/redis-manager'))

const log = intel.getLogger('REST.MODEL.ACCESS_CONTROL_PLAN')
const db = dbManager.createConnection(config.redis_main, log)

/**
 * Class AccessControlPlanModel represents card in database
 * @alias AccessControlPlanModel
 */
class AccessControlPlanModel extends BasicModelImpl {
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
	static get TYPE() { return 'access_control_plans' }

	/**
	 * Models list key in db
	 * @type {string}
	 */
	static get LIST_KEY() { return 'access_control_plan_all' }

	/**
	 * Models keys namespace in db
	 * @type {string}
	 * @readonly
	 */
	static get DB_NAMESPACE() { return 'access_control_plan:' }

	/**
	 * Model description
	 * @type {string}
	 * @readonly
	 */
	static get MODEL_DESCRIPTION() { return 'access control plan' }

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
	static get CREATE_SCRIPT() { return 'access-control-plan/create.lua' }

	/**
	 * Model update redis script
	 * @type {string}
	 * @readonly
	 */
	static get UPDATE_SCRIPT() { return 'access-control-plan/update.lua' }

	/**
	 * Model deletion redis script
	 * @type {string}
	 * @readonly
	 */
	static get DELETE_SCRIPT() { return 'access-control-plan/delete.lua' }

	/**
	 * Model logger name
	 * @type {string}
	 * @readonly
	 */
	static get LOGGER_NAME() { return 'ACCESS_CONTROL_PLAN' }

	static get NUMBER_PROPS() { return ['naturalWidth', 'naturalHeight'] }

	constructor(data = {}) {
		super(data)
		this.data_ = {
			uuid: data.uuid,
			building: data.building,
			floor: data.floor,
			image: data.image,
			naturalWidth: data.naturalWidth,
			naturalHeight: data.naturalHeight,
			markers: data.markers
		}
	}

	get uuid() { return this.data_.uuid }

	get building() { return this.data_.building }

	get floor() { return this.data_.floor }

	get name() {
		const buildingName = this.data_.building ? `${this.data_.building}` : 'Вне здания'
		const floorName = this.data_.floor ? `этаж ${this.data_.floor}` : 'без этажа'

		return `${buildingName}, ${floorName}`
	}

	get image() { return this.data_.image }

	get naturalWidth() { return this.data_.naturalWidth }

	get naturalHeight() { return this.data_.naturalHeight }

	get markers() { return this.data_.markers }

	set uuid(value) { this.data_.uuid = value }

	set building(value) { this.data_.building = value }

	set floor(value) { this.data_.floor = value }

	set image(value) { this.data_.image = value }

	set naturalWidth(value) { this.data_.naturalWidth = value }

	set naturalHeight(value) { this.data_.naturalHeight = value }

	set markers(value) { this.data_.markers = value }
}

module.exports = AccessControlPlanModel
