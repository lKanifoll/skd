const mqtt = require('mqtt')
const genUuid = require('uuid/v1')

const AlertAntiSpam = require('../util/alert-anti-spam')
const alertAntiSpam = new AlertAntiSpam()

module.exports = function(RED) {
  function notifier(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const log = node.context().global.getLogger('EXECUTOR.NOTIFIER')
    const config = node.context().global.skdConfig
    const topic = '/' + config.serial + config.notification_events_topic

    const client = mqtt.connect(config.mqtt_server)
    node.status({ fill: 'yellow', shape: 'ring', text: 'disconnected' })
    client.on('connect', () => {
      log.info('Successfully connected to MQTT')
      node.status({ fill: 'green', shape: 'dot', text: 'connected' })
    })

    node.on('input', msg => {
      const event = msg.payload
      if (!event || !event.type || !event.reason) { return log.warn(`Bad notification event data: ${JSON.stringify(event)}`) }

      const currentDate = new Date()
      const setTime = time => time < 10 ? '0' + time : time
      let alert_data = false

      // Список тревог, которые будут отображаться, как из события ALERT, так и INFO (одна тревога - 2 ключа alert + info)
      // Можно переделать такую проверку просто на наличие значения в is_alert в NodeRed
      // Например is_alert: 'access-point' -> событие относится к типу тревог и записывается в журнал
      // is_alert: '' -> событие относится к типу тревог, но в журнал не записывается
      const alerts_reasons = {
        'Взлом точки прохода': true,
        'Удержание двери на точке прохода': true,
        'Дверь на точке прохода закрыта': true,
        'Точка прохода закрыта': true
      }

      const data = {
        uuid: genUuid(),
        timestamp: Date.now(),
        tz_offset: process.env.TZ_OFFSET,
        controller: config.serial,

        type: event.type, // event_type
        reason: event.reason, // event_reason
        source_type: event.source_type || 'HARDWARE', // event_system_type
        source: event.source || '', // access_point_uuid
      }

      if (event.is_alert && alerts_reasons[event.event_reason]) {
        alert_data = {
          ...data,
          access_point_uuid: event.access_point_uuid,
          access_point_name: event.access_point_name,
          event_system_type: event.event_system_type || 'HARDWARE',
          event_type: event.event_type,
          event_reason: event.event_reason,
          event_date: setTime(currentDate.getDate()) + "." + setTime((currentDate.getMonth()+1)) + "."  + setTime(currentDate.getFullYear()),
          event_time: setTime(currentDate.getHours()) + ":" + setTime(currentDate.getMinutes()) + ":" + setTime(currentDate.getSeconds()),
          is_alert: event.is_alert
        }
      }

      if (event.error_code) { data.error_code = event.error_code }
      client.publish(topic, JSON.stringify(data), { qos: 2 })

      if (alert_data && alertAntiSpam.handle(alert_data)) {
        const topic = '/' + config.serial + config.alerts_events_topic
        client.publish(topic, JSON.stringify(alert_data), { qos: 2 })
      }
    })

    node.on('close', done => client.end(done))
  }

    RED.nodes.registerType('skd-notifier', notifier)
}
