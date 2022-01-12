const mqtt = require('mqtt')
const redis = require('redis')
const localized = require('../util/localization')

function readCardData(db, code) {
  return new Promise((resolve, reject) => {
    db.hgetall('card:' + code, (err, res) => {
      if (err) { return reject(new Error(`Error reading card ${code} data: ${err}`)) }
      res.ext_privileges = res.ext_privileges ? res.ext_privileges.split(',') : []
      resolve(res)
    })
  })
}

function readApState(db, point) {
  return new Promise((resolve, reject) => {
    db.hget('access_point:' + point, 'state', (err, res) => {
      if (err) { return reject(new Error(`Error reading access point ${point} state: ${err}`)) }
      resolve(res || 'NORMAL')
    })
  })
}

function readUserAccessPoint(db, user) {
  return new Promise((resolve, reject) => {
    db.hget('token:' + user, 'access_point', (err, res) => {
      if (err) { return reject(new Error(`Error reading user ${user} access point: ${err}`)) }
      resolve(res)
    })
  })
}

function readUserName(db, user) {
  return new Promise((resolve, reject) => {
    db.hmget(`staff:${user}`, 'surname', 'name', 'second_name', (err, res) => {
      if (err) { return reject(new Error(`Error reading user ${user} name: ${err}`)) }
      resolve(`${res[0]} ${res[1]}${res[2] ? (' ' + res[2]) : ''}`)
    })
  })
}

module.exports = function(RED) {
  function codeHandler(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)
    const node = this
    const log = node.context().global.getLogger('EXECUTOR.SKD_AP_SPEC_CODE_HANDLER')
    const config = node.context().global.skdConfig
    const db = redis.createClient(config.redis_main)
    const client = mqtt.connect(config.mqtt_server)
    const autoTopic = '/' + config.serial + config.automation_topic

    db.on('error', err => log.critical(`Redis error: ${err}`))

    node.status({ fill: 'yellow', shape: 'ring', text: 'disconnected' })
    client.on('connect', () => {
      log.info(`Successfully connected to MQTT server: ${config.mqtt_server}`)
      node.status({ fill: 'green', shape: 'dot', text: 'connected' })
    })

    node.on('input', async msg => {
      const event = msg.payload

      // We handle only access point codes
      if (!('spec_code' in event) || event.spec_code.length > 1) { return }

      log.warn(`Got spec code: ${event.spec_code}`)

      const card = await readCardData(db, event.card_code)
      if (!card || !card.user_uuid) {
        log.warn(`Trying to authorize special code by card ${event.card_code} with no user`)
        return
      }
      const isPersonalPoint = (await readUserAccessPoint(db, card.user_uuid)) === event.access_point.uuid

      try {
        // Check card privileges
        const currentState = await readApState(db, event.access_point.uuid)
        const canSetState = isPersonalPoint || card.ext_privileges.find(priv => priv === 'SET_AP_STATE')
        const canUnGuard = isPersonalPoint || card.ext_privileges.find(priv => priv === 'UNSET_ON_GUARD')
        const canGuard = isPersonalPoint || card.ext_privileges.find(priv => priv === 'SET_ON_GUARD')

        let state = 'NORMAL'
        let description = localized.accessPointStateNormal
        let allowed = false
        switch (event.spec_code) {
          case '1': state = 'NORMAL'; description = localized.accessPointStateNormal; allowed = (canSetState && currentState !== 'GUARDED') || (currentState === 'GUARDED' && canUnGuard); break
          case '2': state = 'BLOCKED'; description = localized.accessPointStateBlocked; allowed = canSetState; break
          case '3': state = 'BLOCKED_SIDE_A'; description = localized.accessPointStateBlocked_side_a; allowed = canSetState; break
          case '4': state = 'BLOCKED_SIDE_B'; description = localized.accessPointStateBlocked_side_b; allowed = canSetState; break
          case '5': state = 'UNBLOCKED'; description = localized.accessPointStateUnblocked; allowed = canSetState; break
          case '6': state = 'GUARDED'; description = localized.accessPointStateGuarded; allowed = canGuard; break
          default: log.warn(`Unknown access point command ${event.spec_code}`)
          return
        }

        // Switch access point state
        if (allowed) {
          // If delay setting on guard flag on
          const timeout = event.access_point.on_guard_set_by_code_timeout_sec

          const command = {
            type: 'ACCESS POINT',
            access_point: event.access_point.uuid,
            state,
            user: card.user_uuid,
            author_id: card.user_uuid,
            author_name: await readUserName(db, card.user_uuid),
            author_type: 'staff'
          }

          if (timeout && state === 'GUARDED') {
            msg.payload.type = 'ON GUARD TIMER ON'
            node.send([msg, {
              payload: {
                type: 'WARN',
                reason: `Точка прохода "${event.access_point.name}" будет переведена переведена в режим "${description}" картой ${event.card_code} через ${timeout} сек.`,
                source: card.user_uuid,
                source_type: 'STAFF'
              }
            }])

            setTimeout(() => client.publish(autoTopic, JSON.stringify(command), { qos: 2 }), timeout*1000)

            return
          }

          client.publish(autoTopic, JSON.stringify(command), { qos: 2 })

          node.send([null, {
            payload: {
              type: 'WARN',
              reason: `Точка прохода "${event.access_point.name}" переведена в режим "${description}" картой ${event.card_code}`,
              source: card.user_uuid,
              source_type: 'STAFF'
            }
          }])
        } else {
          node.send([null, {
            payload: {
              type: 'ALERT',
              reason: `${localized.accessPointSwitchMode.replace('#####', description)} ${event.card_code}`,
              source: card.user_uuid,
              source_type: 'STAFF',
              error_code: 5005
            }
          }])
        }
      } catch (err) {
        log.error(`Error handling special code ${event.spec_code} on ${event.access_point.uuid}: ${err.message}`)
      }
    })

    node.on('close', done => db.quit(() => client.end(() => done())))
  }

  RED.nodes.registerType('skd-ap-spec-code', codeHandler)
}
