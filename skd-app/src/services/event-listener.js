'use strict'
import paho from 'paho-mqtt'
import InfoModel from '../models/info'
import AccessEventModel from '../models/access-event'
import AuditEventModel from  '../models/audit-event'

class EventListener {
  constructor(onConnectionLost, onEvent) {
    this.client_ = new paho.Client(window.location.hostname, 1883, '/mqtt')
    this.client_.onConnectionLost = onConnectionLost || (() => {})
    this.client_.onMessageArrived = message => { this.onMessage(message) }
    this.onEvent_ = onEvent || (() => {})
    this.accessTopic_ = '/events/access'
    this.auditTopic_ = '/events/audit'
  }

  async start() {
    const info = await InfoModel.load()
    this.accessTopic_ = '/' + info.serial + '/events/access'
    this.auditTopic_ = '/' + info.serial + '/events/audit'

    return new Promise((resolve, reject) => {
      this.client_.connect({
        onSuccess: () => {
          client.subscribe('/' + info.serial + '/events/access', {
            onSuccess: () => { resolve() },
            onFailure: res => { reject(res.errorMessage) }
          })
          client.subscribe('/' + info.serial + '/events/audit')
        },
        onFailure: res => { reject(res.errorMessage) }
      })
    })
  }

  stop() {
    this.client_.disconnect()
  }

  onMessage(message) {
    try {
      const event = JSON.parse(message.payloadString)
      switch (message.destinationName) {
        case this.accessTopic_:
          const access = new AccessEventModel(event)
          this.onEvent_(access)
          break;
        case this.auditTopic_:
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
