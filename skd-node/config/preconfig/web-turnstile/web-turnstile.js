const config = require('config')
const intel = require('intel')
const mqtt = require('mqtt')
const path = require('path')
const validator = require('validator')
const DeviceSearchModel = require('../../../nosql/device-search')
const EventSender = require('../../../util/event-sender')
const DeviceModel = require('../../../nosql/device')
const configurator = require('../../../util/configurator')
const cmdTopic = '/' + config.serial + config.device_search_cmd
const eventsTopic = '/' + config.serial + config.device_search_events

class WebTurnstile {

  #accessPoint = {
    "side_a_apb": false,
    "side_b_apb": false,
    "side_a_open_sensor": "{MODULE_UUID}:/input/2",
    "side_b_remote_button": "",
    "privilege": 1,
    "mode": "default",
    "side_b_reader": "{MODULE_UUID}:/reader/1",
    "side_a_reader": "{MODULE_UUID}:/reader/0",
    "side_b_identification_method": "card",
    "side_a_terra": "",
    "side_a_identification_method": "card",
    "side_b_lock": "{MODULE_UUID}:/output/1",
    "side_a_remote_button": "",
    "side_b_terra": "",
    "uuid": "{UUID}",
    "name": "{TURNSTILE_NAME}",
    "type": "turnstile",
    "state": "NORMAL",
    "side_b_open_sensor": "{MODULE_UUID}:/input/5",
    "side_a_lock": "{MODULE_UUID}:/output/0"
  }

  deviceSearch() {
    return new Promise((resolve, reject) => {
      // const ts = Date.now()
      const command = {
        "type": "START",
        "if1": { "baudrates": [115200], "start_addr": 0, "stop_addr": 32 },
        "if2": { "baudrates": [115200], "start_addr": 0, "stop_addr": 32 }
      }
      const client = mqtt.connect(config.mqtt_server)
      client.on('connect', () => {
        client.subscribe(eventsTopic, err => {
          if (err) {
            reject(err)
          }
        })
      })

      client.on('message', async (_topic, message) => {
        const event = JSON.parse(message)
        console.log(_topic, event)
      })

      client.on('error', err => {
        reject(Error(`MQTT error: ${err.message}`))
      })
      DeviceSearchModel.clearSearch(Date.now()).then(() => {
        client.publish(cmdTopic, JSON.stringify(command), { qos: 2 })
        // TODO: опрос статуса и добавление
        setInterval(() => {
          client.publish(cmdTopic, JSON.stringify({ type: "STATUS" }), { qos: 2 })
        }, 1000)
      }).catch(e => e)
    })
  }

  async main() {
    // await this.deviceSearch()
  }
}

module.exports = WebTurnstile