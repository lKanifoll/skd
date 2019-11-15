import * as mqtt from 'mqtt'
import { EventEmitter } from 'events'
import log from 'electron-log'

export default class MqttHandler extends EventEmitter {
  private static readonly SERIAL: string = '221177ee-f8a8-4ddb-9c9b-cbef37d2e4b1'
  private static readonly HW_TOPIC: string = '/' + MqttHandler.SERIAL + '/commands/hardware'

  private client_: any
  private topics_: string[] = [`/${MqttHandler.SERIAL}/events/+`, `/${MqttHandler.SERIAL}/commands/+`]

  constructor(host: string) {
    super()
    this.client_ = mqtt.connect('mqtt://' + host)
    this.client_.on('error', (err: Error) => console.log(`MQTT error: ${err.message}`))
    this.client_.on('connect', () => {
      log.info(`Successfully connected to MQTT server`)
      this.topics_.forEach(topic => {
        this.client_.subscribe(topic)
      })
    })

    this.client_.on('message', this.onMessage.bind(this))
  }

  sendHardwareCommand(command: object) {
    this.client_.publish(MqttHandler.HW_TOPIC, JSON.stringify(command), { qos: 2 })
  }

  onMessage(topic: string, message: string) {
    try {
      // const data = JSON.parse(message)
      if (topic.indexOf('access') !== -1) {
        this.emit('access', message)
        log.info(`Got access event: ${message}`)
      } else if (topic.indexOf('hardware') !== -1) {
        // this.emit(new AccessEvent)
      }
    } catch (err) {
      log.info(`Error message: ${err.message}`)
    }
  }
}
