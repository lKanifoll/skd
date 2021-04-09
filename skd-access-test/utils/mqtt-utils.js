const mqtt = require('mqtt')
const config = require('config')

class MqttUtils {

  static connectToMqtt(topics) {
    return new Promise(resolve => {
      const client = mqtt.connect(config.mqtt_server)
      client.on('connect', () => {
        if (topics && topics.length) {
          client.subscribe(topics, { qos: 2 }, () => resolve(client))
        } else {
          resolve(client)
        }
      })
    })
  }
}

module.exports = MqttUtils