/**
 * Device model module
 * @module nosql/device
 * @see module:nosql/device
 * @see module:nosql/access-point
 * @see module:util/configurator
 */

const intel = require('intel')
const redis = require('redis')
const config = require('config')
const path = require('path')
const { v1: genUuid } = require('uuid')
const Util = require(path.join(__dirname, './util'))
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const RequestError = require(path.join(__dirname, '../util/request-error'))
const configurator = require(path.join(__dirname, '../util/configurator'))
const replicator = require(path.join(__dirname, '../util/replicator'))

const mqtt = require('mqtt')
const deviceStatusTopic = '/' + config.serial + config.device_search_events

const client = mqtt.connect(config.mqtt_server)
client.on('connect', () => {
  client.subscribe(deviceStatusTopic, err => {
    if (err) { log.error(`Error subscribing to topic "${deviceStatusTopic}": ${err}`) }
    else { log.info(`Successfully subscribed to config reply topic "${deviceStatusTopic}"`) }
  }, { qos: 2 })
})

client.on('message', async (topic, message) => {
  message = JSON.parse(message)
  if (message.device != null) {
    const takenDevice = message.device
    const currentDevice = await DeviceModel.findByAddr(config.serial, takenDevice.address)

    if (
      currentDevice != null &&
      currentDevice.data_.vendor !== takenDevice.vendor &&
      currentDevice.data_.model_name === takenDevice.model_name &&
      currentDevice.data_.vendor_name === takenDevice.vendor_name
    ) {
      currentDevice.data_.vendor = takenDevice.vendor
      currentDevice.data_.sw_ver = takenDevice.sw_ver
      currentDevice.data_.serial_num = takenDevice.serial_num
      await currentDevice.update(currentDevice.json())
    }
  }
})

const log = intel.getLogger('REST.MODEL.DEVICE')
const db = redis.createClient(config.redis_config)
db.on('error', err => log.critical(`Redis error: ${err}`))

// Sanely close redis connection
process.on('SkdClose', () => {
  client.end()
  db.quit()
})

replicator.on('devicesListChanged', () => {
  configurator.sendRequest({ type: 'RELOAD HAL DEVICE LIST' })
})

replicator.on('devicesListUpdated', () => {
  configurator.sendRequest({ type: 'UPDATE HAL DEVICE LIST' })
})

replicator.on('devicesRedundancyUpdated', () => {
  configurator.sendRequest({ type: 'RELOAD REDUNDANCY CONFIG' })
})

/**
 * @class SubdeviceModel represents DeviceModel subdevice model
 * @alias SubdeviceModel
 * @see module:nosql/device
 */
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
    const model = await Util.readModel(db, `device_subdev:${deviceUuid}:${address}`)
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

/**
 * Class DeviceModel represents device
 * @alias DeviceModel
 */
class DeviceModel {
  /**
   * @typedef DeviceModel.DeviceParameters
   * @type {Object}
   * @property {string} uuid
   * @property {string} controller   - device host controller serial number
   * @property {string} address      - device address on host controller bus
   * @property {string} type
   * @property {SubdeviceModel.SubdeviceParams} subdevices
   * @property {string} access_point - access point UUID to which device attached or empty string
   */

  /**
   * Audit events object type
   * @type {string}
   * @readonly
   */
  static get TYPE() { return 'devices' }

  /**
   * Models list key in db
   * @type {string}
   */
  static get LIST_KEY() { return 'devices_all' }

  /**
   * Get all devices
   * @return {Promise<string[]>} - devices UUIDs list
   */
  static readAllIds() {
    return Util.readModelList(db, DeviceModel.LIST_KEY)
  }

  /**
   * Get devices count
   * @return {number}  devices count
   */
  static count() {
    return Util.countModels(db, DeviceModel.LIST_KEY)
  }

  /**
   * Read all devices from configuration database
   * @return {Promise<DeviceModel[]>} promise with array of devices or error
   */
  static async readAll() {
    const models = await Util.listModels(db, DeviceModel.LIST_KEY, 'device:', DeviceModel, 'device')
    await Promise.all(models.map(model => model.readSubdevices()))
    return models
  }

  /**
   * Read devices page
   * @param  {number}  id   - page id
   * @param  {number}  size - page size
   * @return {Promise<DeviceModel[]>}      devices models page
   */
  static async readPage(id, size) {
    const devices = await Util.readModelsPage(db, id, size, DeviceModel.LIST_KEY, 'device:', DeviceModel, 'device')
    await Promise.all(devices.map(device => device.readSubdevices()))
    return devices
  }

  /**
   * Read list of devices
   * @param  {number[]} devices - devices UUIDs list
   * @return {Promise<DeviceModel[]>}       promise with read models array
   */
  static async readList(devices) {
    const models = await Util.readModels(db, devices.map(uuid => `device:${uuid}`), DeviceModel, 'device')
    await Promise.all(models.map(model => model.readSubdevices()))
    return models
  }

  /**
   * Read devices with error page
   * @param  {number}  id   - page id
   * @param  {number}  size - page size
   * @return {Promise<DeviceModel[]>}      devices models page
   */
  static async readErrorPage(id, size) {
    const devices = await Util.readModelsPage(db, id, size, 'devices_have_errors', 'device:', DeviceModel, 'device')
    await Promise.all(devices.map(device => device.readSubdevices()))
    return devices
  }

  /**
   * Read devices with notification page
   * @param  {number}  id   - page id
   * @param  {number}  size - page size
   * @return {Promise<DeviceModel[]>}      devices models page
   */
  static async readNotificationsPage(id, size) {
    const devices = await Util.readModelsPage(db, id, size, 'devices_have_notifications', 'device:', DeviceModel, 'device')
    await Promise.all(devices.map(device => device.readSubdevices()))
    return devices
  }

  /**
   * Find device by UUID
   * @param  {string} uuid - device UUID
   * @return {Promise<DeviceModel|null>}      promise with found device, null or error
   */
  static async findById(uuid) {
    const model = await Util.readModel(db, `device:${uuid}`, DeviceModel, 'device')
    if (model) {
      await model.readSubdevices()
    }

    return model
  }

  /**
   * Get devices on specified controller
   * @param  {string}  serial - controller serial
   * @return {Promise<DeviceModel[]>}        devices on controller
   */
  static async findByController(serial) {
    const models = await Util.listModels(db, 'controller_devices:' + serial, 'device:', DeviceModel, 'device')
    await Promise.all(models.map(model => model.readSubdevices()))
    return models
  }

  /**
   * Find device on controller by address
   * @param  {string}  controller - controller to search for device
   * @param  {string}  address    - device address
   * @return {Promise<DeviceModel>}            - promise with found device or null
   */
  static async findByAddr(controller, address) {
    const uuid = await new Promise((resolve, reject) => {
      db.get(`device_search:${controller}:${address}`, (err, res) => {
        if (err) { return reject(new Error(`Error searching for device id db: ${err}`)) }
        resolve(res || null)
      })
    })

    if (!uuid) { return null }

    return this.findById(uuid)
  }

  /**
   * Get devices controllers list
   * @return {Promise<string[]>} controllers serials list
   */
  static getControllersList() {
    return new Promise((resolve, reject) => {
      db.lrange('devices_controllers', 0, -1, (err, res) => {
        if (err) { return reject(new Error(`Error reading controllers list from db: ${err}`)) }
        resolve(res)
      })
    })
  }

  /**
   * Create default (on-board) device with address /0
   * @return {Promise} empty promise
   */
  static createDefault() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('device/create-default.lua')
      if (sha) {
        const uuid = config.default_device_uuid
        db.evalsha(sha, 2, uuid, config.serial, err => {
          if (err) { return reject(new Error(`Error creating default device as ${uuid}: ${err}`)) }
          replicator.replicate('device/create-default.lua', [uuid, config.serial], [])
            .catch(err => log.error(`Error replicating 'device/create-default.lua': ${err.message}`))

          log.info(`Successfully created default device ${uuid}`)
          resolve()
        })
      } else {
        reject(new Error(`'device/create-default.lua' script not present in db`))
      }
    })
  }

  /**
   * Constructs DeviceModel object
   * @param {DeviceModel.DeviceParameters} data - device parameters
   */
  constructor(data) {
    if (data) {
      this.data_ = data
      if (data.subdevices) {
        if (Array.isArray(data.subdevices)) {
          this.subdevices_ = data.subdevices.map(subdev => new SubdeviceModel(subdev, data.uuid))
        }
        delete this.data_.subdevices
      } else {
        this.subdevices_ = []
      }
      this.data_.baudrate = data.baudrate ? Number.parseInt(data.baudrate, 10) : 115200
    } else {
      /**
       * Raw device data
       * @private
       * @type {DeviceModel.DeviceParameters}
       */
      this.data_ = {
        uuid: genUuid(),
        name: '',
        controller: null,
        address: null,
        baudrate: 115200
      }
      this.subdevices_ = []
    }
  }

  /**
   * Device UUID
   * @type {string}
   */
  get uuid() { return this.data_.uuid }

  /**
   * Attached controller serial number
   * @type {string}
   */
  get controller() { return this.data_.controller }

  /**
   * Device address
   * @type {string}
   */
  get address() { return this.data_.address }

  /** @type {string} */
  get name() { return this.data_.name }

  /** @type {number} */
  get baudrate() { return this.data_.baudrate }

  /**
   * Attached access point UUID
   * @see module:nosql/access_point~AccessPointModel
   * @type {string}
   */
  get access_point() { return this.data_.access_point }
  /** @type {number|string|undefined} */
  get rev_id() { return this.data_.rev_id }
  /** @type {SubdeviceModel[]} */
  get subdevices() { return this.subdevices_ }

  /**
   * Create device in db
   * @details Not replicated. Method called only on controllers data synchronization
   * @return {Promise} empty promise on success
   */
  create() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('device/create.lua')
      if (sha) {
        db.evalsha(sha, 2, this.uuid, this.controller, JSON.stringify(this.json()), (err, res) => {
          if (err) { return reject(new Error(`Error creating device with address ${this.address}, as ${this.uuid}: ${err}`)) }

          if (res === 'ok') {
            resolve()
          } else {
            reject(new RequestError(409, `Устройство с UUID ${this.uuid} уже существует`))
          }
        })
      } else {
        reject(new Error(`'device/create.lua' script not present in db`))
      }
    })
  }

  /**
   * Read subdevices data
   * @return {Promise<SubdeviceModel[]>} promise with array of subdevices
   */
  async readSubdevices() {
    this.subdevices_ = await SubdeviceModel.readAll(this.data_.uuid)
  }

  /**
   * Set device data replication revision
   * @param {number|string} revision - device revision
   * @returns {Promise} empty promise on success
   */
  setRevision(revision) {
    return new Promise((resolve, reject) => {
      db.hset('device:' + this.uuid, 'rev_id', revision, err => {
        if (err) { return reject(new Error(`Error setting revision to device ${this.device}: ${err.message}`)) }
        resolve()
      })
    })
  }

  /**
   * Update device with new data
   * @param  {DeviceModel.DeviceParameters} data - updated parameters
   * @return {Promise}      empty promise or error
   */
  update(data) {
    if (this.address !== data.address) {
      return Promise.reject(new RequestError(400, `Address can't be changed from this API`))
    }

    this.data_.name = data.name
    if (this.subdevices_.length !== data.subdevices.length) {
      return Promise.reject(new RequestError(400, `Can change only "name" parameter for subdevices`))
    }

    this.data_.rev_id = Number.parseInt(this.data_.rev_id, 10) + 1
    const oldBaudrate = this.data_.baudrate
    this.data_.baudrate = data.baudrate

    const subdevs = data.subdevices.map(subdev => new SubdeviceModel(subdev, data.uuid))
    for (const sub of this.subdevices_) {
      delete sub.data_.state
      delete sub.data_.is_in_use
      delete sub.data_.error_status
      const found = subdevs.find(item => item.address === sub.address)
      if (!found || !sub.isUpdateValid(found)) {
        return Promise.reject(new RequestError(400, `Can change only "name" parameter for subdevices: ${JSON.stringify(sub.json())}`))
      }
    }

    this.subdevices_ = subdevs

    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('device/update.lua')
      if (sha) {
        const dataStr = JSON.stringify(this.data_)
        const subdevStr = JSON.stringify(data.subdevices)
        db.evalsha(sha, 1, this.uuid, dataStr, subdevStr, (err, res) => {
          if (err) { reject(new Error(`Error executing delete script for device ${this.uuid}: ${err}`)) }

          if (res) {
            // Configure OSDP speed
            if (oldBaudrate !== this.data_.baudrate) {
              configurator.sendRequest({
                req_id: genUuid(),
                type: 'OSDP-device',
                address: this.data_.address,
                'curr-baudrate': oldBaudrate,
                'new-baudrate': this.data_.baudrate
              })
            }

            replicator.replicate('device/update.lua', [this.uuid], [dataStr, subdevStr])
              .catch(err => log.error(`Error replicating 'device/update.lua': ${err.message}`))
            replicator.onDevicesUpdate()
            resolve()
          } else {
            reject(new RequestError(404, `Device ${this.uuid} does not exist`))
          }
        })
      } else {
        reject(new Error(`'device/update.lua' script not present in db`))
      }
    })
  }

  /**
   * Delete device from db
   * @return {Promise} empty promise or error
   */
  delete() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('device/delete.lua')
      if (sha) {
        db.evalsha(sha, 1, this.uuid, (err, res) => {
          if (err) { reject(new Error(`Error executing delete script for device ${this.uuid}: ${err}`)); return }

          if (res) {
            configurator.sendRequest({ type: 'RELOAD HAL DEVICE LIST' })
            replicator.replicate('device/delete.lua', [this.uuid, config.serial], [])
              .catch(err => log.error(`Error replicating 'device/delete.lua': ${err.message}`))
            resolve()
          } else {
            reject(new RequestError(404, `Device ${this.uuid} does not exist`))
          }
        })
      } else {
        reject(new Error(`'device/delete.lua' script not present in db`))
      }
    })
  }

  /**
   * Get JSON representation of DeviceModel
   * @return {DeviceModel.DeviceParameters} raw device data
   */
  json() {
    const ret = {}
    for (const key in this.data_) {
      ret[key] = this.data_[key]
    }

    ret.subdevices = []
    this.subdevices_.forEach(subdev => {
      ret.subdevices.push(subdev.json())
    })

    delete ret.rev_id

    return ret
  }
}

module.exports = DeviceModel
