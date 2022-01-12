const mqtt = require('mqtt')
const redis = require('redis')
const localized = require('../util/localization')

function getApState(db, uuid) {
  return new Promise((resolve, reject) => {
    db.hget('access_point:' + uuid, 'state', (err, res) => {
      if (err) { reject(new Error(`Error getting access point ${uuid} state: ${err}`)) }
      else { resolve(res || 'NORMAL') }
    })
  })
}

function checkApState(db, uuid, state) {
  return new Promise((resolve, reject) => {
    db.hget('access_point:' + uuid, 'state', (err, res) => {
      if (err) { reject(new Error(`Error getting access point ${uuid} state: ${err}`)) }
      else { resolve((res || 'NORMAL') === state) }
    })
  })
}

module.exports = function(RED) {
  function blocker(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const config = node.context().global.skdConfig
    const log = node.context().global.getLogger('EXECUTOR.AP_TMP_BLOCKER')

    const db = redis.createClient(config.redis_main)
    const client = mqtt.connect(config.mqtt_server)
    const topic = '/' + config.serial + config.automation_topic

    db.on('error', err => log.critical(`Redis error: ${err}`))

    node.status({ fill: 'yellow', shape: 'ring', text: 'disconnected' })
    client.on('connect', () => {
      log.info(`Successfully connected to MQTT server: ${config.mqtt_server}`)
      node.status({ fill: 'green', shape: 'dot', text: 'connected' })
    })

    node.on('input', async msg => {
      try {
        const point = msg.payload.access_point
        const savedState = await getApState(db, point.uuid)

        const blockState = msg.payload.access_request.from_side === 'a' ? 'BLOCKED_SIDE_A' : 'BLOCKED_SIDE_B'

        // Door already blocked
        if (savedState === blockState || savedState === 'BLOCKED') {
          node.send({
            payload: {
              type: 'ALERT',
              reason: `${localized.accessPointBlockBrutforceId} "${point.name}"`,
              source_type: 'SECURITY',
              source: point.uuid,
              error_code: 5003
            }
          })
          log.info(`Skipping point ${point.uuid} blocking on brutefoce: ap already blocked`)
          return
        }

        // Block
        client.publish(topic, JSON.stringify({
          type: 'ACCESS POINT',
          access_point: point.uuid,
          state: blockState,
          author_id: point.uuid,
          author_name: `${localized.accessPointShort} "${point.name}"`,
          author_type: 'access_points'
        }), { qos: 2 })

        node.send({
          payload: {
            type: 'ALERT',
            reason: `{localized.accessPointBrutforceId} "${point.name}"`,
            source_type: 'SECURITY',
            source: point.uuid,
            error_code: 5003
          }
        })

        // Return to initial state on timeout
        setTimeout(() => {
          checkApState(db, point.uuid, blockState)
            .then(notChanged => {
              if (notChanged) {
                client.publish(topic, JSON.stringify({
                  type: 'ACCESS POINT',
                  access_point: point.uuid,
                  state: savedState,
                  author_id: point.uuid,
                  author_name: `${localized.accessPointShort} "${point.name}"`,
                  author_type: 'access_points'
                }), { qos: 2 })
                node.send({
                  payload: {
                    type: 'INFO',
                    reason: localized.accessPointRestoredBruteforce.replace('#####', point.name),
                    source_type: 'SECURITY',
                    source: point.uuid,
                    error_code: 5003
                  }
                })
              } else {
                log.warn(`Access point ${point.uuid} state changed during brutefoce timeout, skipping changin state to saved (${savedState})`)
              }
            })
        }, point.bruteforce_block_timeout_min*60000)

      } catch (err) {
        log.error(`Error blocking access point on brute foce: ${err.message}`)
      }
    })

    node.on('close', done => {
      db.quit(() => client.end(done()))
    })
  }

  RED.nodes.registerType('skd-ap-tmp-blocker', blocker)
}
