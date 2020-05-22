const redis = require('redis')
const mqtt = require('mqtt')

async function getAutomations(db, deviceUuid, subdevAddr) {
  const list = subdevAddr ?
    'access_points_automation_sensor:' + deviceUuid + ':' + subdevAddr :
    'access_points_automation_code:' + deviceUuid

  const uuids = await new Promise((resolve, reject) => {
    db.lrange(list, 0, -1, (err, res) => {
      if (err) { return reject(new Error(`Error getting sensor automations from db: ${err}`)) }
      resolve(res)
    })
  })

  if (!uuids.length) { return [] }

  const multi = db.multi()
  const autos = []
  uuids.forEach(uuid => {
    multi.hgetall('access_points_automation:' + uuid, (err, res) => {
      if (!err && res) { res.return_to_initial_state = res.return_to_initial_state == '1'; autos.push(res) }
    })
  })

  await new Promise((resolve, reject) => {
    multi.exec(err => {
      if (err) { return reject(new Error(`Error getting automations data from db: ${err}`)) }
      resolve()
    })
  })

  autos.forEach(auto => {
    multi.lrange('access_points_automation_points:' + auto.uuid, 0, -1, (err, res) => {
      if (err || !res) { auto.access_points = [] }
      else { auto.access_points = res }
    })
  })

  await new Promise((resolve, reject) => {
    multi.exec(err => {
      if (err) { return reject(new Error(`Error getting automations access points list from db: ${err}`)) }
      resolve()
    })
  })

  return autos
}

async function saveInitialState(db, auto) {
  const multi = db.multi()

  // Get access points current state
  const states = []
  auto.access_points.forEach(point => {
    multi.hget('access_point:' + point, 'state', (err, res) => {
      if (!err && res) { states.push({ uuid: point, state: res }) }
    })
  })

  await new Promise((resolve, reject) => {
    multi.exec(err => {
      if (err) { reject(new Error(`Error getting access points state: ${err}`)) }
      else { resolve() }
    })
  })

  // Save state
  const key = 'access_points_automation_initial:' + auto.uuid
  multi.del(key)
  states.forEach(state => {
    multi.hset(key, state.uuid, state.state)
  })

  return new Promise((resolve, reject) => {
    multi.exec(err => {
      if (err) { reject(new Error(`Error saving access points state: ${err}`)) }
      else { resolve() }
    })
  })
}

async function getInitialStates(db, auto) {
  const multi = db.multi()
  const key = 'access_points_automation_initial:' + auto.uuid

  // Read saved state
  const saved = await new Promise((resolve, reject) => {
    db.hgetall(key, (err, res) => {
      if (err) { reject(new Error(`Error reading saved state from db for ${auto.uuid}: ${err}`)) }
      else { resolve(res || {}) }
    })
  })

  // Read current states
  Object.keys(saved).forEach(point => {
    multi.hget('access_point:' + point, 'state', (err, res) => {
      if (err || res !== auto.access_points_state) { delete saved[point] }
    })
  })
  multi.del(key)

  await new Promise((resolve, reject) => {
    multi.exec(err => {
      if (err) { reject(new Error(`Error collecting initial states: ${err}`)) }
      else { resolve() }
    })
  })

  return Object.keys(saved).map(uuid => { return { uuid, state: saved[uuid] } })
}

async function checkAutomationsTimeout(db, client, autoTopic, node, log) {
  try {
    const ids = await new Promise((resolve, reject) => {
      db.lrange('access_points_automations_all', 0, -1, (err, res) => {
        if (err) { reject(new Error(`Error listing automations: ${err}`)) }
        else { resolve(res || []) }
      })
    })

    for (let uuid of ids) {
      try {
        const ts = await new Promise((resolve, reject) => {
          db.get('access_points_automation_time:' + uuid, (err, res) => {
            if (err) { reject(new Error(`Error reading timestamp: ${err}`)) }
            else { resolve(res) }
          })
        })

        const time = Number.parseInt(ts, 10)
        if (!ts || Number.isNaN(time) || time > Date.now()) { continue }

        // Handle state returning timeout
        let auto = {}
        const multi = db.multi()
        multi.hgetall('access_points_automation:' + uuid, (err, res) => {
          if (err || !res) { log.error(`Error reading automation ${uuid}: ${err || ' null data'}`) }
          else { auto = res }
        })

        multi.lrange('access_points_automation_points:' + uuid, 0, -1, (err, res) => {
          if (err || !res) { auto.access_points = [] }
          else { auto.access_points = res }
        })

        multi.del('access_points_automation_time:' + uuid)

        await new Promise((resolve, reject) => {
          multi.exec(err => {
            if (err) { reject(new Error(`Error reading auto data from db: ${err}`)) }
            else { resolve() }
          })
        })

        if (!auto.uuid) { continue }

        log.info(`Reverting automation ${auto.uuid} (${auto.name})`)
        //  Send notification
        node.send({
          payload: {
            type: 'INFO',
            reason: `Отмена автоматизации точек прохода "${auto.name}"`,
            source: auto.uuid,
            source_type: 'SERVICE',
            error_code: 3003
          }
        })

        // Set access points state
        const states = await getInitialStates(db, auto)
        states.forEach(state => {
          client.publish(autoTopic, JSON.stringify({ type: 'ACCESS POINT', access_point: state.uuid, state: state.state }), { qos: 2 })
        })

      } catch (err) {
        log.error(`Error processing automation ${uuid} timeout: ${err.message}`)
        continue
      }
    } // for

  } catch (err) {
    log.error(`Error checking automations timeout: ${err.message}`)
  }
}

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

module.exports = function(RED) {
  function automation(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const log = node.context().global.getLogger('EXECUTOR.SKD_AP_AUTOMATION')
    const config = node.context().global.skdConfig
    const db = redis.createClient(config.redis_main)
    const client = mqtt.connect(config.mqtt_server)
    const autoTopic = '/' + config.serial + config.automation_topic
    const mergeSha = node.context().global.LuaLoader.getScriptSha('merge-automation-states.lua')

    db.on('error', err => log.critical(`Redis error: ${err}`))

    node.status({ fill: 'yellow', shape: 'ring', text: 'disconnected' })
    client.on('connect', () => {
      log.info(`Successfully connected to MQTT server: ${config.mqtt_server}`)
      node.status({ fill: 'green', shape: 'dot', text: 'connected' })
    })

    const timer = setInterval(() => checkAutomationsTimeout(db, client, autoTopic, node, log), 5000)
    node.on('input', async msg => {
      const event = msg.payload
      let card = null
      let isPersonalPoint = false

      if ('card_code' in event) {
        card = await readCardData(db, event.card_code)
        if (!card || !card.user_uuid) {
          log.warn(`Trying to authorize special code by card ${event.card_code} with no user`)
          return
        }
        isPersonalPoint = (await readUserAccessPoint(db, card.user_uuid)) === event.access_point.uuid
      }

      // Handle special code on access point
      if (('spec_code' in event) && event.spec_code.length == 1) {
        try {
          // Check card privileges
          const currentState = await readApState(db, event.access_point.uuid)
          const canSetState = isPersonalPoint || card.ext_privileges.find(priv => priv === 'SET_AP_STATE')
          const canUnGuard = isPersonalPoint || card.ext_privileges.find(priv => priv === 'UNSET_ON_GUARD')
          const canGuard = isPersonalPoint || card.ext_privileges.find(priv => priv === 'SET_ON_GUARD')

          let state = 'NORMAL'
          let description = 'дежурный'
          let allowed = false
          switch (event.spec_code) {
            case '1': state = 'NORMAL'; description = 'дежурный'; allowed = (canSetState && currentState !== 'GUARDED') || (currentState === 'GUARDED' && canUnGuard); break
            case '2': state = 'BLOCKED'; description = 'заблокирована'; allowed = canSetState; break
            case '3': state = 'BLOCKED_SIDE_A'; description = 'заблокирована сторона А'; allowed = canSetState; break
            case '4': state = 'BLOCKED_SIDE_B'; description = 'заблокирована сторона B'; allowed = canSetState; break
            case '5': state = 'UNBLOCKED'; description = 'разблокирована'; allowed = canSetState; break
            case '6': state = 'GUARDED'; description = 'на охране'; allowed = canGuard; break
            default: log.warn(`Unknown access point command ${event.spec_code}`)
            return
          }

          // Switch access point state
          if (allowed) {
            client.publish(autoTopic, JSON.stringify({ type: 'ACCESS POINT', access_point: event.access_point.uuid, state, user: card.user_uuid }))
            node.send({
              payload: {
                type: 'WARN',
                reason: `Точка прохода переведена в режим "${description}" картой ${event.card_code}`,
                source: card.user_uuid,
                source_type: 'STAFF'
              }
            })
          } else {
            node.send({
              payload: {
                type: 'ALERT',
                reason: `Несанкционированная попытка перевода в режим "${description}" картой ${event.card_code}`,
                source: card.user_uuid,
                source_type: 'STAFF',
                error_code: 5005
              }
            })
          }
        } catch (err) {
          log.error(`Error handling special code ${event.spec_code} on ${event.access_point.uuid}: ${err.message}`)
        }
        return
      }

      // Handle automation trigger
      try {
        if (event.spec_code) {
          if (event.spec_code.length > 3) {
            log.warn(`Unsupported spec code ${event.spec_code}, skipping...`)
            return
          }
          if (!card.ext_privileges.find(priv => priv === 'START_AUTOMATION')) {
            node.send({
              payload: {
                type: 'ALERT',
                reason: `Несанкционированная попытка активации автоматизации картой ${event.card_code}`,
                source: card.user_uuid,
                source_type: 'STAFF',
                error_code: 5006
              }
            })
            return
          }
        }

        const autos = event.spec_code ? (await getAutomations(db, event.spec_code)) : (await getAutomations(db, event.device.uuid, event.subdev_addr))
        for (let auto of autos) {
          if (!event.spec_code && auto.sensor_line_control == '1' && event.data.error) {
            log.warning(`Automation trigger device has error status: ${event.data.error}, skipping signal`)
            continue
          }

          if (event.spec_code || (auto.sensor_type === 'NC' && !event.data.state) || (auto.sensor_type === 'NO' && event.data.state)) {
            const triggered = await new Promise((resolve, reject) => {
              db.evalsha(mergeSha, 1, auto.uuid, (err, res) => {
                if (err) { reject(new Error(`Error checking/merging saved state in db for ${auto.uuid}: ${err}`)) }
                else { resolve(!!res) }
              })
            })

            if (triggered) {
              log.warning(`Automation ${auto.uuid} (${auto.name}) double triggering detected`)
            }

            //  Send notification
            node.send({
              payload: {
                type: 'WARN',
                reason: `Сработала автоматизация точек прохода "${auto.name}"`,
                source: auto.uuid,
                source_type: 'SERVICE',
                error_code: 3003
              }
            })

            if (auto.return_to_initial_state) {
              if (!triggered) { await saveInitialState(db, auto) }
              if (auto.state_return_timout_sec) {
                // Write timestamp
                await new Promise(resolve => {
                  db.set('access_points_automation_time:' + auto.uuid, Date.now() + Number.parseInt(auto.state_return_timout_sec, 10)*1000, err => {
                    if (err) { log.error(`Error setting automation state return timestamp: ${err}`) }
                    resolve()
                  })
                })
              }
            }

            // Set access points state
            auto.access_points.forEach(point => {
              client.publish(autoTopic, JSON.stringify({ type: 'ACCESS POINT', access_point: point, state: auto.access_points_state }))
            })
          } else if (auto.return_to_initial_state && !auto.state_return_timout_sec) {
            //  Send notification
            node.send({
              payload: {
                type: 'INFO',
                reason: `Отмена автоматизации точек прохода "${auto.name}"`,
                source: auto.uuid,
                source_type: 'SERVICE',
                error_code: 3003
              }
            })

            const states = await getInitialStates(db, auto)
            states.forEach(state => {
              client.publish(autoTopic, JSON.stringify({ type: 'ACCESS POINT', access_point: state.uuid, state: state.state }))
            })
          }
        }
      } catch (err) {
        log.error(`Error handling automation on device: ${event.device_addr}:${event.subdev_addr}: ${err.message}`)
      }
    })

    node.on('close', done => {
      clearInterval(timer)
      db.quit(() => client.end(() => done()))
    })
  }

  RED.nodes.registerType('skd-ap-automation', automation)
}
