const config = require('config')
const intel = require('intel')
const log = intel.getLogger('REST.LOAD_PRECONFIG.TURNSTILE')
const DeviceModel = require('../../../nosql/device')
const AccessPointModel = require('../../../nosql/access-point')
const AccessProfileModel = require('../../../nosql/access-profile')
const StaffModel = require('../../../nosql/staff')
const {v1: genUuid} = require('uuid')
const mqtt = require('mqtt')
const DeviceSearchModel = require('../../../nosql/device-search')
const cmdTopic = '/' + config.serial + config.device_search_cmd
const eventsTopic = '/' + config.serial + config.device_search_events
const fs = require('fs')
const path = require("path");
/**
 * Класс для работы с веб-турникетом
 */
class WebTurnstile {
  /**
   * Метод для поиска устройств
   * @returns {Promise<boolean>} - Возвращает true, если поиск успешно завершен
   */
  deviceSearch() {
    return new Promise((resolve, reject) => {
      const command = {
        "type": "START",
        "if1": {"baudrates": [115200], "start_addr": 0, "stop_addr": 32},
        "if2": {"baudrates": [115200], "start_addr": 0, "stop_addr": 32}
      }
      let interval = 0
      const errorTimeout = setTimeout(() => {
        log.error('Preconfig boot timeout')
        reject('Preconfig boot timeout')
      }, 60000)
      const client = mqtt.connect(config.mqtt_server)
      client.on('connect', () => {
        client.subscribe(eventsTopic, err => {
          if (err) {
            clearTimeout(errorTimeout)
            reject(err)
          }
        })
      })

      client.on('message', (topic, message) => {
        log.debug(message)
        const m = JSON.parse(message.toString())
        if (m.if1?.status === "STOPPED" || m.if2?.status === "STOPPED") {
          clearInterval(interval)
          clearTimeout(errorTimeout)
          client.end()
          return resolve(true)
        }
      })

      client.on('error', err => {
        clearTimeout(errorTimeout)
        reject(Error(`MQTT error: ${err.message}`))
      })
      try {
        DeviceSearchModel.clearSearch(Date.now()).then(() => {
          client.publish(cmdTopic, JSON.stringify(command), {qos: 2})
          interval = setInterval(() => {
            client.publish(cmdTopic, JSON.stringify({type: "STATUS"}), {qos: 2})
          }, 1000)
        }).catch(err => {
          throw err
        })
      } catch (err) {
        log.error(`Device search error ${err.message}`)
        clearTimeout(errorTimeout)
        reject(err)
      }
    })
  }

  /**
   * Метод для форматирования данных устройства
   * @param {object} device - Объект устройства
   * @returns {object} - Отформатированный объект устройства
   */
  formatDevice(device) {
    const deviceType = device.address === '/0' ? 'Контроллер' : 'Модуль доступа';
    return {
      address: device.address,
      uuid: device.uuid,
      name: `${device.controller}: ${deviceType} ${device.model_name} ${device.address}`,
      subdevices: device.subdevices.reduce((acc, subdevice) => {
        acc[subdevice.address] = subdevice.name;
        return acc;
      }, {}),
      baudrate: device.baudrate,
      newAddress: ""
    };
  }

  /**
   * Главный метод для выполнения предварительной настройки
   * @param {object} preconfig - Объект предварительной настройки
   * @returns {Promise<void>} - Возвращает промис без значения
   */
  async main(preconfig) {
    const selfPoints = await AccessPointModel.readSelfAll(config.serial)
    if (selfPoints.length) {
      return
    }
    const addresses = (await DeviceModel.findByController(config.serial)).map(device => device.address)
    const
      CONTROLLER_HW_UUID = genUuid(),
      CONTROLLER_UUID = genUuid(),
      MODULE_HW_UUID = genUuid(),
      MODULE_UUID = genUuid(),
      ACCESS_POINT_UUID = genUuid(),
      ACCESS_PROFILE_UUID = genUuid(),
      STAFF_UUID = genUuid(),
      TURNSTILE_NAME = `Турникет ${config.serial}`
    let restoreData = null
    if (fs.existsSync(`${__dirname}/cachedConfig.json`)) {
      try {
        restoreData = JSON.parse(fs.readFileSync(path.join(process.cwd(), './config/preconfig/cachedConfig.json')).toString('utf-8')).preconfig
      } catch (err) {
        log.error(`Error reading cached preconfig file ${err.message}`)
        restoreData = null
      }
    }
    if (restoreData === null) {
      restoreData = JSON.parse(
        JSON.stringify(preconfig)
          .replace(new RegExp("{CONTROLLER_HW_UUID}", 'g'), CONTROLLER_HW_UUID)
          .replace(new RegExp("{CONTROLLER_UUID}", 'g'), CONTROLLER_UUID)
          .replace(new RegExp("{MODULE_HW_UUID}", 'g'), MODULE_HW_UUID)
          .replace(new RegExp("{MODULE_UUID}", 'g'), MODULE_UUID)
          .replace(new RegExp("{ACCESS_POINT_UUID}", 'g'), ACCESS_POINT_UUID)
          .replace(new RegExp("{TURNSTILE_NAME}", 'g'), TURNSTILE_NAME)
          .replace(new RegExp("{SERIAL}", 'g'), config.serial)
          .replace(new RegExp("{ACCESS_PROFILE_UUID}", 'g'), ACCESS_PROFILE_UUID)
          .replace(new RegExp("{STAFF_UUID}", 'g'), STAFF_UUID)
      )
      const cached = {preconfig: restoreData}
      fs.writeFileSync(path.join(process.cwd(), './config/preconfig/cachedConfig.json'), JSON.stringify(cached, null, 2))
    }
    // TODO: Очистка при ошибках
    for (const device of restoreData.devices) {
      if (!addresses.includes(device.address)) {
        try {
          await DeviceSearchModel.addFoundDevice(new Date().getTime(), device)
          await DeviceSearchModel.saveFoundDevice(this.formatDevice(Object.assign({}, device)))
        } catch (err) {
          log.error(`Device create error ${err.message}`)
          return err
        }
      }
    }

    for (const accessPoint of restoreData.access_points) {
      try {
        await new AccessPointModel(accessPoint).create()
        log.debug(`Access point create for turnstile`)
      } catch (err) {
        log.error(`Access point create error ${err.message}`)
        return err
      }
    }
    for (const accessProfile of restoreData.access_profiles) {
      try {
        await new AccessProfileModel(accessProfile).create()
        log.debug(`Access profile create for turnstile`)
      } catch (err) {
        log.error(`Access profile create error ${err.message}`)
        return err
      }
    }
    for (const staff of restoreData.staff) {
      try {
        await new StaffModel(staff).create()
        log.debug(`Staff create for turnstile`)
      } catch (err) {
        log.error(`Staff create error ${err.message}`)
        return err
      }
    }
  }
}

module.exports = WebTurnstile
