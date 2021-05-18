/**
 * Configurator module
 * @module util/configurator
 * @see Configurator
 */

const mqtt = require('mqtt')
const config = require('config')
const intel = require('intel')
const fs = require('fs')
const path = require('path')
const Notifier = require(path.join(__dirname, './notifier'))
const { v1: genUuid } = require('uuid')

const log = intel.getLogger('REST.CONFIGURATOR')
const setTopic = '/' + config.serial + config.config_set_topic
const replyTopic = '/' + config.serial + config.config_reply_topic
const licenceTopic = '/' + config.serial + config.licence_topic

// Configure MQTT
const client = mqtt.connect(config.mqtt_server)
client.on('connect', () => {
  log.info(`Successfully connected to MQTT server ${config.mqtt_server}`)
  client.subscribe(replyTopic, err => {
    if (err) { log.error(`Error subscribing to topic "${replyTopic}": ${err}`) }
    else { log.info(`Successfully subscribed to config reply topic "${replyTopic}"`) }
  }, { qos: 2 })
  client.subscribe(licenceTopic, err => {
    if (err) { log.error(`Error subscribing to licence topic "${licenceTopic}": ${err.message}`) }
  }, { qos: 2 })
})
client.on('error', err => {
  log.error(`MQTT error: ${err}`)
})

// Licence
let basicLicence = true
const readLicence = () => {
  return new Promise(resolve => {
    if (!config.licence_file_path) {
      client.publish(licenceTopic, JSON.stringify({ type: 'CHECK LICENCE', licence: {} }), { qos: 2 })
      basicLicence = true
      return resolve()
    }

    fs.readFile(config.licence_file_path, (err, data) => {
      if (err) {
        log.debug(`Error reading licence file from ${config.licence_file_path}: ${err.message}`)
        basicLicence = true
        client.publish(licenceTopic, JSON.stringify({ type: 'CHECK LICENCE', licence: {} }), { qos: 2 })
      } else {
        try {
          const text = data.toString()
          const licence = JSON.parse(text)
          client.publish(licenceTopic, JSON.stringify({ type: 'CHECK LICENCE', licence }), { qos: 2 })
          basicLicence = licence.license !== 'enterprise' || licence.serial !== config.serial
        } catch (err) {
          basicLicence = true
          log.error(`Error parsing licence file: ${err.message}`)
        }
      }

      return resolve()
    })
  })
}
const licenceTimer = setInterval(readLicence, 180000)

// Sanely close MQTT connection
process.on('SkdClose', () => {
  client.end()
  clearInterval(licenceTimer)
})

/**
 * @class Configurator represents system configurator
 * @alias Configurator
 */
class Configurator {
  constructor() {
    this.handlers_ = {}
  }

  get is_basic_licence() { return basicLicence }
  set is_basic_licence(value) { basicLicence = value }

  sendRequest(request) {
    client.publish(setTopic, JSON.stringify(request), { qos: 2 })
  }

  addHandler(req_id, handler) {
    this.handlers_[req_id] = handler
  }

  removeHandler(req_id) {
    delete this.handlers_[req_id]
  }

  handleReply(reply) {
    const handler = this.handlers_[reply.req_id]
    if (handler) {
      handler(reply)
    }
  }

  readLicenceFile() {
    return readLicence()
  }

  upgradeLicence(req_id, licence, skipReplication = false) {
    Notifier.notify(Notifier.INFO, 'Начато обновления лицензии', Notifier.SRC_SERVICE, 'Сервис лицензии')
    client.publish(licenceTopic, JSON.stringify({ type: 'UPGRADE LICENCE', licence, req_id }))

    if (!skipReplication) { process.emit('replicateLicence', licence) }
  }
}

/**
 * Configurator singleton
 * @type {Configurator}
 */
const configurator = new Configurator()

client.on('message', (topic, message) => {
  if (topic === replyTopic) {
    try {
      log.verbose(`Got config reply message: ${message}`)
      const event = JSON.parse(message)
      if (event.type === 'IP ADDRESS CHANGED') {
        process.emit('UpdateCert')
      } else {
        configurator.handleReply(event)
      }
    } catch (err) {
      log.error(`Error parsing config reply message ${message}: ${err.message}`)
    }
  } else if (topic === licenceTopic) {
    try {
      const data = JSON.parse(message)
      if (data.type === 'LICENCE UPGRADED') {
        Notifier.notify(Notifier.INFO, 'Лицензия успешно обновлена', Notifier.SRC_SERVICE, 'Сервис лицензии')
        readLicence().then(() => configurator.handleReply(data)).catch(err => {
          log.error(`Configurator LICENCE UPGRADED -> client.on(message) -> ${err}`)
        })
      } else if (data.type === 'LICENCE UPGRADE FAILED') {
        Notifier.notify(Notifier.ALERT, 'Ошибка обновления лицензии', Notifier.SRC_SERVICE, 'Сервис лицензии')
        configurator.handleReply(data)
      } else if (data.type === 'LICENCE CURRUPTED') {
        log.error('Licence corrupted! Failing back to BASIC')
        readLicence().catch(err => {
          log.error(`Configurator LICENCE CURRUPTED -> client.on(message) -> ${err}`)
        })
        Notifier.notify(Notifier.ALERT, 'Файл лицензии повреждён', Notifier.SRC_SERVICE, 'Сервис лицензии')
      }
    } catch (err) {
      log.error(`Error handling licence message ${message}: ${err.message}`)
    }
  }
})

process.on('licenceUpgrade', licence => {
  configurator.upgradeLicence(genUuid(), licence, true)
})

module.exports = configurator
