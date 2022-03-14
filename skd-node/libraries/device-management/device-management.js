/**
 * DeviceManagement model module
 * @module libraries/device-management
 * @see DeviceManagement
 */

const mqtt = require('mqtt')
const config = require('config')
const intel = require('intel')

const log = intel.getLogger('SERVER.LIBRARIES.DEVICE_MANAGEMENT')
const client = mqtt.connect(config.mqtt_server)

// Configure MQTT client
client.on('connect', () => {
  log.info(`Successfully connected to MQTT server ${config.mqtt_server}`)
})
client.on('error', err => {
  log.error(`Bus error: ${err}`)
})

// Sanely close redis connection
process.on('SkdClose', () => {
  client.end()
})

/**
 * Class DeviceManagement represents available device events
 * @alias DeviceManagement
 */
class DeviceManagement {
  /** Send device pass event */
  static sendPassEvent(params) {
    const passEventBody = this.getPassEventBody(params)
    console.log('!!!passEventBody', passEventBody)
    return this.sendDeviceEvent(passEventBody)
  }
  
  /** Send universal device event */
  static sendDeviceEvent(params) {
    const message = this.getDeviceEventBody(params)
    console.log('config.events_topic', config.events_topic)
    console.log('message', message)
    // this.sendEvent(config.events_topic, message)
    return this.sendEvent('/events/hardware', message)
  }
  
  /** Send universal device event with custom topic */
  static sendEvent(topic, message) {
    const fullTopic = '/' + config.serial + topic
    const jsonMessage = JSON.stringify(message)
    return new Promise((resolve, reject) => {
      client.publish(fullTopic, jsonMessage, { qos: 2 }, err => {
        if (err) {
          log.error(`Error sending event "${jsonMessage}" to MQTT server: ${err}`)
          reject(`Error sending event "${jsonMessage}" to MQTT server: ${err}`)
        }
        resolve()
      })
    })
  }
  
  static getDeviceEventBody(params) {
    const data = params.data || {}
    return {
      type: 'DEVICE MANAGEMENT',
      device_addr: params.device_addr,
      subdev_addr: params.subdev_addr,
      subdev_type: params.subdev_type,
      timestamp: Date.now(),
      command: {
        type: params.type,
        data: {
          error: data.error || '',
          state: typeof data.state === 'boolean' ? data.state : true,
          temporary: typeof data.temporary === 'boolean' ? data.temporary : data.temporary || true,
          /** в node red время задержки считывается из конфигурации точки прохода, отсюда не читает */
          time: data.time || 0,
        },
        device_addr: params.device_addr,
        subdev_addr: params.subdev_addr,
        subdev_type: params.subdev_type,
      }
    }
  }
  
  static getPassEventBody(params) {
    const data = params.data || {}
    return {
      type: 'OUT CONTROL',
      data: {
        error: data.error || '',
        state: typeof data.state === 'boolean' ? data.state : true,
        temporary: typeof data.temporary === 'boolean' ? data.temporary : data.temporary || true,
        /** в node red время задержки считывается из конфигурации точки прохода, отсюда не читает */
        time: data.time || 0,
      },
      device_addr: params.device_addr,
      subdev_addr: params.subdev_addr,
      subdev_type: params.subdev_type,
    }
  }
}

module.exports = DeviceManagement
