/**
 * @class SubdeviceModel represents DeviceModel subdevice model
 * @alias SubdeviceModel
 * @see module:nosql/device
 */

const intel = require('intel')
const redis = require('redis')
const config = require('config')
const Util = require('./util')

const log = intel.getLogger('REST.MODEL.DEVICE')
const db = redis.createClient(config.redis_config)
db.on('error', err => log.critical(`Redis error: ${err}`))

class SubdeviceModel {
    /**
     * @typedef SubdeviceModel.SubdeviceParams
     * @type {object}
     * @property {string}  address      - subdevice address (with device address prefix)
     * @property {string}  type         - subdevice type
     * @property {boolean} control      - subdevice line notify control
     * @property {string}  name         - subdevice name
     * @property {string}  notification - subdevice notification
     * @property {boolean} is_in_use    - subdevice is_in_use
     * @property {string}  state        - subdevice state
     * @property {string}  error_status - subdevice error_status
     * @property {string}  access_point - access point UUID of which subdevice is a part of
     */

    /**
     * Read all subdevices of specified device
     * @param  {string}  deviceUuid - device UUID
     * @return {Promise<SubdeviceModel[]>} - promise with all subdevices
     */
    static async readAll(deviceUuid) {
        const models = await Util.listModels(db, `device_subdevs_all:${deviceUuid}`, `device_subdev:${deviceUuid}:`, SubdeviceModel, 'subdevice')
        models.forEach(model => { model.device = deviceUuid })
        await Promise.all(models.map(model => model.isInUse()))
        return models
    }

    /**
     * Find subdevice by address
     * @param  {string}  deviceUuid - device UUID
     * @param  {string}  address    - subdevice address in device
     * @return {Promise<SubdeviceModel>}            - promise with subdevice or null
     */
    static async findByAddr(deviceUuid, address) {
        const model = await Util.readModel(db, `device_subdev:${deviceUuid}:${address}`, SubdeviceModel, 'subdevice')
        if (model) { model.device = deviceUuid; await model.isInUse() }
        return model
    }

    /**
     * Create new subdevice model instance
     * @param {SubdeviceModel.SubdeviceParams} data - subdevice data
     * @param {string} device - subdevice host UUID
     */
    constructor(data, device) {
        this.data_ = data
        this.deviceUuid_ = device ?  device : ''

        if ('control' in data) {
            this.data_.control = !!data.control
        } else {
            this.data_.control = false
        }

        delete this.data_.is_in_use
    }

    /** @type string */
    get access_point() { return this.data_.access_point }

    /** @type string */
    get type() { return this.data_.type }

    /** @type string */
    get address() { return this.data_.address }

    /** @type string */
    get id() { return `${this.deviceUuid_}:${this.data_.address}` }

    /** @type string */
    get device() { return this.deviceUuid_ }

    /** @type string */
    get error_status() { return this.data_.error_status }

    /** @type string */
    set device(uuid) { this.deviceUuid_ = uuid }

    /** @type string */
    set access_point(uuid) { this.data_.access_point = uuid }

    /**
     * Check if subdevice update is valid
     * @param  {object}  other - new data
     * @return {Boolean}       valid/not valid
     */
    isUpdateValid(other) {
        for (const key of Object.keys(this.data_)) {
            if (key === 'name' || key === 'notification' || key === 'access_point' || key === 'control') { continue }
            if (this.data_[key] !== other.data_[key]) { log.warn(`Wrong subdev update: ${this.data_[key]} != ${other.data_[key]}`); return false }
        }

        return true
    }

    /**
     * Check if subdevice is in use in system
     * @return {Promise<Boolean>} promise with yes or no
     */
    isInUse() {
        if (this.data_.access_point || this.data_.notification ||
            this.type === 'tamper' || this.type === 'link') { this.data_.is_in_use = true; return Promise.resolve(true) }

        return new Promise((resolve, reject) => {
            const multi = db.multi()
            multi.select(config.redis_main.db)
            multi.llen('access_points_automation_sensor:' + this.id, (err, res) => {
                if (!err) { this.data_.is_in_use = !!res; resolve(!!res) }
            })
            multi.select(config.redis_config.db)

            multi.exec(err => {
                if (err) { reject(new Error(`Error checking device for automatic use: ${err}`)) }
            })
        })
    }

    /**
     * Get subdevice JSON representation
     * @return {object} - subdevice as JSON object
     */
    json() {
        return this.data_
    }
}

module.exports = SubdeviceModel