const mqtt = require('mqtt')
const redis = require('redis')

async function readConfiguration(db, serial, r3Config, log) {
  try {
    r3Config.active = false
    r3Config.zones.clear()
    r3Config.points.clear()

    r3Config.active = await new Promise((resolve, reject) => {
      db.get('r3_integration:state', (err, res) => {
        if (err) { reject(new Error(`Error reading R3 integration state: ${err}`)) }
        else { resolve(res === 'ACTIVE') }
      })
    })

    if (!r3Config.active) { return log.info('R3 integration inactive') }

    const config = await new Promise((resolve, reject) => {
      db.hgetall('r3_integration:' + serial, (err, res) => {
        if (err) { reject(new Error(`Error reading R3 integration config: ${err}`)) }
        else { resolve(res || null) }
      })
    })

    if (!config) { return log.info('Controller not connected to R3') }

    r3Config.active = true
    delete config.controller
    delete config.ms1_address

    Object.keys(config).forEach(key => {
      const zone = Number.parseInt(key, 10)
      const zpoints = config[key] ? config[key].split(',') : []
      r3Config.zones.set(zone, zpoints)
      zpoints.forEach(point => {
        const pzones = r3Config.points.get(point)
        if (pzones) {
          if (!pzones.find(item => item == zone )) { pzones.push(zone) }
        } else {
          r3Config.points.set(point, [zone])
        }
      })
    })
    log.info('Successfully read R3 integration configuration: ' + JSON.stringify(config))
  } catch (err) {
    log.error(`Error reading R3 integration configuration: ${err.message}`)
  }
}

function readApState(db, point) {
  return new Promise((resolve, reject) => {
    db.hget('access_point:' + point, 'state', (err, res) => {
      if (err) { reject(new Error(`Error reading access point state: ${err}`)) }
      else { resolve(res) }
    })
  })
}

function r3Integration(RED) {
  function startR3Integration(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const log = node.context().global.getLogger('EXECUTOR.R3')
    const config = node.context().global.skdConfig
    const r3Events = '/' + config.serial + config.r3_events_topic
    const r3Cmd = '/' + config.serial + config.r3_commands_topic
    const autoTopic = '/' + config.serial + config.automation_topic
    const configTopic = '/' + config.serial + config.config_set_topic
    const apStateTopic = '/' + config.serial + config.access_point_state_topic
    const notifTopic = '/' + config.serial + config.notification_events_topic

    const client = mqtt.connect(config.mqtt_server)
    const db = redis.createClient(config.redis_config)
    const mainDb = redis.createClient(config.redis_main)
    const r3Config = {
      active: false,
      zones: new Map(),
      points: new Map()
    }

    db.on('error', err => log.critical(`Redis config error: ${err}`))
    mainDb.on('error', err => log.critical(`Redis main error: ${err}`))

    node.status({ fill: 'yellow', shape: 'ring', text: 'disconnected' })
    node.on('close', () => { db.quit(); mainDb.quit(); client.end() })

    client.on('error', err => log.error(`MQTT error: ${err.message}`))
    client.on('connect', () => {
      client.subscribe([r3Events, configTopic, apStateTopic, notifTopic], { qos: 2 }, err => {
        if (err) { log.error(`Error subscribing to topics: ${err.message}`) }
        else {
          log.info('Successfully subscribed to topics')
          node.status({ fill: 'green', shape: 'dot', text: 'connected' })
          readConfiguration(db, config.serial, r3Config, log).then(() => client.publish(r3Cmd, JSON.stringify({ type: 'STATUS' }), { qos: 2 }))
        }
      })
    })

    client.on('message', (topic, message) => {
      try {
        if (topic === configTopic) {
          const event = JSON.parse(message)
          if (event.type === 'RELOAD R3 CONFIG') {
            readConfiguration(db, config.serial, r3Config, log)
              .then(() => client.publish(r3Cmd, JSON.stringify({ type: 'STATUS' }), { qos: 2 }))
              .catch(err => log.error(err.message))
          }
          return
        }

        if (!r3Config.active) { return }

        const event = JSON.parse(message)

        if (topic === apStateTopic) {
          // Skip changes from ourselves
          if (event.source == 'R3') { return }
          
          const point = event.uuid
          readApState(mainDb, point)
            .then(state => {
              const pzones = r3Config.points.get(point)
              log.debug(`Sending security update for zones: ${JSON.stringify(pzones)}`)
              if (state === 'GUARDED') {
                if(event.type === 'ALERT' && event.event_reason === 'Взлом точки прохода') {
                  if (pzones) { client.publish(r3Cmd, JSON.stringify({ type: 'SET ALARM', zones: pzones })) }
                } else {
                  if (pzones) { client.publish(r3Cmd, JSON.stringify({ type: 'SET SECURITY ON', zones: pzones })) }
                }
              } else {
                if (pzones) { client.publish(r3Cmd, JSON.stringify({ type: 'SET SECURITY OFF', zones: pzones })) }
              }
            })
            .catch(err => log.error(`Error getting access point ${point} state: ${err}`))
          return
        }

        if(topic === notifTopic)
        {
          if(event.type === 'ALERT' && event.error_code == 5002) // trig if only break-in access point
          {
            const point = event.source
            readApState(mainDb, point)
              .then(state => {
                const pzones = r3Config.points.get(point)
                log.debug(`Sending security update for zones: ${JSON.stringify(pzones)}`)
                if (state === 'GUARDED') {
                  if (pzones) { client.publish(r3Cmd, JSON.stringify({ type: 'SET ALARM', zones: pzones })) }
                }
              })
              .catch(err => log.error(`Error getting access point ${point} state: ${err}`))
            return                
          }
        }

        if (!event.type === 'STATUS') { return log.warn(`Unexpeced R3 event type ${event.type}`) }
        log.debug(`Got R3 status update for zones: ${JSON.stringify(event.zones)}`)
        event.zones.forEach(zone => {
          const zpoints = r3Config.zones.get(zone.id) || []
          zpoints.forEach(point => {
            readApState(mainDb, point)
              .then(state => {
                const author = {
                  author_id: 'integration',
                  author_name: 'R3',
                  author_type: 'r3'
                }

                if (zone.status === 'SECURITY ON') {
                  if (state !== 'GUARDED') { client.publish(autoTopic, JSON.stringify({ type: 'ACCESS POINT', access_point: point, state: 'GUARDED', source: 'R3', ...author })) }
                } else {
                  if (state === 'GUARDED') { client.publish(autoTopic, JSON.stringify({ type: 'ACCESS POINT', access_point: point, state: 'NORMAL', source: 'R3', ...author })) }
                }
              })
              .catch(err => log.error(err.message))
          })
        })
      } catch (err) {
        log.error(`Error handling new R3 event: ${message}, error: ${err.message}`)
      }
    })
  }

  RED.nodes.registerType('skd-r3-integration', startR3Integration)
}

module.exports = r3Integration
