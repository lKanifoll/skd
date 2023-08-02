const config = require('config')
const intel = require('intel')
const log = intel.getLogger('REST.LOAD_PRECONFIG.TURNSTILE')
const DeviceModel = require('../../../nosql/device')
const AccessPointModel = require('../../../nosql/access-point')
const AccessProfileModel = require('../../../nosql/access-profile')
const StaffModel = require('../../../nosql/staff')
const mqtt = require('mqtt')
const DeviceSearchModel = require('../../../nosql/device-search')
const cmdTopic = '/' + config.serial + config.device_search_cmd
const eventsTopic = '/' + config.serial + config.device_search_events

class WebTurnstile {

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

  async main(preconfig) {
    const selfPoints = await AccessPointModel.readSelfAll(config.serial)
    if (selfPoints.length) {
      return
    }
    const addresses = (await DeviceModel.findByController(config.serial)).map(device => device.address)
    const
      CONTROLLER_HW_UUID = `3ace6dc8-3127-11ee-be56-${config.serial}`,
      CONTROLLER_UUID = `05d4fa60-3127-11ee-be56-${config.serial}`,
      MODULE_HW_UUID = `05d4f948-3127-11ee-be56-${config.serial}`,
      MODULE_UUID = `05d4f81c-3127-11ee-be56-${config.serial}`,
      ACCESS_POINT_UUID = `05d4f6d2-3127-11ee-be56-${config.serial}`,
      ACCESS_PROFILE_UUID = `05d4f420-3127-11ee-be56-${config.serial}`,
      STAFF_UUID = `da3a8dca-3126-11ee-be56-${config.serial}`,
      TURNSTILE_NAME = `Турникет ${config.serial}`
    const restoreData = JSON.parse(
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
    // TODO: Очистка при ошибках
    for (const device of restoreData.devices) {
      if (!addresses.includes(device.address)) {
        try {
          await new DeviceModel(device).create()
        } catch (err) {
          log.error(`Device create error ${err.message}`)
          return err
        }
      }
    }
    for (const accessPoint of restoreData.access_points) {
      try {
        await new AccessPointModel(accessPoint).create()
      } catch (err) {
        log.error(`Access point create error ${err.message}`)
        return err
      }
    }
    for (const accessProfile of restoreData.access_profiles) {
      try {
        await new AccessProfileModel(accessProfile).create()
      } catch (err) {
        log.error(`Access profile create error ${err.message}`)
        return err
      }
    }
    for (const staff of restoreData.staff) {
      try {
        await new StaffModel(staff).create()
      } catch (err) {
        log.error(`Staff create error ${err.message}`)
        return err
      }
    }
  }
}

module.exports = WebTurnstile
