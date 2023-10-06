const { v1: genUuid } = require('uuid')
const config = require('config')
const mqtt = require('mqtt')
const { notification_events_topic, access_commands_topic, alerts_events_topic, serial } = config
const intel = require('intel')
const NotificationEventModel = require('../../nosql/notification-event')
const AccessEventModel = require('../../nosql/access-event')

const log = intel.getLogger('REST.CHANNELS')

const client = mqtt.connect(config.mqtt_server)
client.on('connect', () => {
  log.info('Successfully connected to MQTT server ' + config.mqtt_server)
})

const TOPICS_MAPS = {
  [`/${serial}${notification_events_topic}`]: NotificationEventModel.DESCRIPTION_MAP,
  [`/${serial}${access_commands_topic}`]: AccessEventModel.DESCRIPTION_MAP,
  [`/${serial}${alerts_events_topic}`]: null,
}

const TOPICS = Object.keys(TOPICS_MAPS)

class Channel {
  static channels = new Map()

  constructor(data){
    this.serial = data?.controller || null
    this.type = data?.type || 'TELEGRAM'
    this.id = data?.id || genUuid()

    if(serial === this.serial) this.subscribeMqtt()
  }

  subscribeMqtt(){
    TOPICS.forEach(topic => {
      client.subscribe(topic, err => {
        if (err) { return log.error(`Error subscribing to topics: ${err.message}`) }
      })
    })

    client.on('message', (topic, message) => {
      const msg = JSON.parse(message)
      const userType = msg.user_type === 'visitor' ? 'Посетитель' : 'Сотрудник'
      const map = TOPICS_MAPS[topic]
      const mapDscr = map?.get(msg.type)?.get(msg.reason)
      const messageSting = mapDscr ? `${mapDscr}, ${msg.access_point_name}, ${userType}: ${msg.user_name || 'Неизвестно'}` : msg.reason
      this.sendMessage(messageSting)
    })
  }
}

module.exports = Channel
