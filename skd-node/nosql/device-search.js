const config = require('config')
const intel = require('intel')
const path = require('path')
const { v1: genUuid } = require('uuid')
const Util = require(path.join(__dirname, 'util'))
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const RequestError = require(path.join(__dirname, '../util/request-error'))
const replicator = require(path.join(__dirname, '../util/replicator'))
const configurator = require(path.join(__dirname, '../util/configurator'))
const dbManager = require(path.join(__dirname, '../util/redis-manager'))

const log = intel.getLogger('REST.MODEL.DEVICE_SEARCH')
const db = dbManager.createConnection(config.redis_search, log)

class SubdeviceModel {
  static readAll(device) {
    return Util.listModels(db, `found_device_subdevs:${device}`, `found_device_subdev:${device}:`, SubdeviceModel, 'found subdevice')
  }

  constructor(params) {
    this.data_ = params
  }

  json() { return this.data_ }
}

class DeviceSearchModel {
  static addFoundDevice(timestamp, device) {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('device_search/add.lua')
      if (sha) {
        device.timestamp = timestamp
        db.evalsha(sha, 1, device.address, JSON.stringify(device), err => {
          if (err) { reject(new Error(`Error adding newly found device: ${err}`)); return }
          resolve()
        })
      } else {
        reject(new Error(`'device_search/add.lua' script not present in db`))
      }
    })
  }

  static async readFoundDevices() {
    const models = await Util.listModels(db, 'found_devices_all', 'found_device:', DeviceSearchModel, 'found device')
    await Promise.all(models.map(model => model.readSubdevices()))
    return models
  }

  static clearSearch(timestamp) {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('device_search/cleanup.lua')
      if (sha) {
        db.evalsha(sha, 1, timestamp, err => {
          if (err) { reject(new Error(`Error clearing device search: ${err}`)); return }
          resolve()
        })
      } else {
        reject(new Error(`'device_search/cleanup.lua' script not present in db`))
      }
    })
  }

  static saveFoundDevice(device) {
    return new Promise((resolve, reject) => {
      const createSha = LuaLoader.getScriptSha('device/create.lua')
      if (!createSha) {
        reject(new Error(`'device_search/create.lua' script not present in db`))
        return
      }

      const sha = LuaLoader.getScriptSha('device_search/save.lua')
      if (sha) {
        const subdevices = device.subdevices
        delete device.subdevices
        db.evalsha(sha, 2, device.address, device.uuid, config.serial, JSON.stringify(device), JSON.stringify(subdevices), (err, res) => {
          if (err) { reject(new Error(`Error clearing device search: ${err}`)); return }

          if (res === null) {
            reject(new RequestError(404, `Device with address ${device.address} is not in search results`))
            return
          }

          if (res[0] === 'ok') {
            // Save device to main db
            const oldBaudrate = Number.parseInt(res[1], 10)
            let dataStr = res[2]
            if(device.newAddress) {
              const dev = JSON.parse(dataStr)
              dev.address = device.newAddress
              dataStr = JSON.stringify(dev)
              DeviceSearchModel.addFoundDevice(new Date().getTime(), dev)
                .catch((err) => log.error(`Error adding custom device for found devices: ${err.message} ${err.stack}`))
            }
            db.evalsha(createSha, 2, device.uuid, config.serial, dataStr, (err, res) => {
              if (err) { return reject(new Error(`Error adding device with address ${device.address}, as ${device.uuid} (data: ${dataStr}): ${err}`)) }

              if (res === 'ok') {
                // Configure OSDP speed and address
                if ((oldBaudrate !== device.baudrate) || (device.newAddress !== device.address)) {
                  configurator.sendRequest({
                    req_id: genUuid(),
                    type: 'OSDP-device',
                    address: device.address,
                    newaddress: device.newAddress,
                    'curr-baudrate': oldBaudrate,
                    'new-baudrate': device.baudrate
                  })
                }

                // Replicate device creation
                replicator.replicate('device/create.lua', [device.uuid, config.serial], [dataStr])
                  .catch(err => log.error(`Error replicating 'device/create.lua': ${err.message}`))
                resolve()
              } else {
                reject(new RequestError(409, `Устройство с UUID ${device.uuid} уже существует`))
              }
            })
          } else {
            reject(new RequestError(res[0], res[1]))
          }
        })
      } else {
        reject(new Error(`'device_search/save.lua' script not present in db`))
      }
    })
  }

  constructor(params) {
    this.data_ = params
    this.data_.baudrate = params.baudrate ? Number.parseInt(params.baudrate, 10) : 115200
    delete this.data_.timestamp
    this.subdevices_ = []
  }

  get address() { return this.data_.address }

  async readSubdevices() {
    this.subdevices_ = await SubdeviceModel.readAll(this.address)
  }

  json() {
    const ret = {}
    Object.keys(this.data_).forEach(key => {
      ret[key] = this.data_[key]
    })

    ret.subdevices = []
    this.subdevices_.forEach(sub => ret.subdevices.push(sub.json()))

    return ret
  }
}

module.exports = DeviceSearchModel
