'use strict'
import paho from 'paho-mqtt'
import InfoModel from '../models/info'
import AccessEventModel from '../models/access-event'
import AuditEventModel from  '../models/audit-event'

class EventListener {
  constructor(onConnectionLost, onEvent) {
    this.client_ = new paho.Client(window.location.hostname, 8883, '', 'skd-app12345')
    this.client_.onConnectionLost = onConnectionLost || (() => {})
    this.client_.onMessageArrived = message => { this.onMessage(message) }
    this.onEvent_ = onEvent || (() => {})
    this.accessTopic_ = '/events/access'
    this.accessCmdTopic_ = '/commands/access'
    this.auditTopic_ = '/events/audit'
    this.auditCmdTopic_ = '/commands/audit'
  }

  async start() {
    const info = await InfoModel.load()
    this.accessTopic_ = '/' + info.serial + '/events/access'
    this.accessCmdTopic_ = '/' + info.serial + '/commands/access'
    this.auditTopic_ = '/' + info.serial + '/events/audit'
    this.auditCmdTopic_ = '/' + info.serial + '/commands/audit'

    return new Promise((resolve, reject) => {
      console.log('Connecting to MQTT')
      this.client_.connect({
        mqttVersion: 4,
        useSSL: true,
        // reconnect: true,
        onSuccess: () => {
          console.log('Connected to ' + info.serial)
          this.client_.subscribe('/' + info.serial + '/+/access', {
            onSuccess: () => { console.log('Connected to MQTT server'); resolve() },
            onFailure: res => { reject(new Error(res.errorMessage)) }
          })
          this.client_.subscribe('/' + info.serial + '/+/audit')
        },
        onFailure: res => {
          console.error('Failure')
          reject(new Error(`${res.errorMessage}, code: ${res.errorCode}`))
        }
      })
    })
  }

  stop() {
    try {
      this.client_.disconnect()
    } catch (err) {
      ;;
    }
  }

  onMessage(message) {
    console.log('New message: ' + message.payloadString)
    try {
      const event = JSON.parse(message.payloadString)
      switch (message.destinationName) {
        case this.accessTopic_:
        case this.accessCmdTopic_:
          const access = new AccessEventModel(event)
          this.onEvent_(access)
          break;
        case this.auditTopic_:
        case this.accessCmdTopic_:
          const audit = new AuditEventModel(event)
          this.onEvent_(audit)
          break;
      }
    } catch (err) {
      this.onEvent_(null, err)
    }
  }
}

export default EventListener
