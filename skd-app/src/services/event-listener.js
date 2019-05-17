'use strict'
import paho from 'paho-mqtt'
import InfoModel from '../models/info'
import AccessEventModel from '../models/access-event'
import AuditEventModel from  '../models/audit-event'
import genUuid from 'uuid/v1'

class EventListener {
  constructor(onConnectionLost, onEvent) {
    this.client_ = new paho.Client(window.location.hostname, 8883, '', genUuid())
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
      this.client_.connect({
        mqttVersion: 4,
        useSSL: true,
        reconnect: true,
        onSuccess: () => {
          this.client_.subscribe('/' + info.serial + '/+/access', {
            onSuccess: () => { resolve() },
            onFailure: res => { reject(new Error(res.errorMessage)) }
          })
          this.client_.subscribe('/' + info.serial + '/+/audit')
        },
        onFailure: res => {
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
