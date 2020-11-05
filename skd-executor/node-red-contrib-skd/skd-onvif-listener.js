const parser = require('fast-xml-parser')
const fetch = require('node-fetch');
const redis = require('redis')
const mqtt = require('mqtt')

const SUBSCRIPTION_TIME_IN_MINUTES = 60
const PULLING_TIMEOUT_IN_MILLISECONDS = 20000
const XML_PULLING_TIMEOUT_IN_SECONDS = PULLING_TIMEOUT_IN_MILLISECONDS / 1000
const MESSAGE_LIMIT = 100

let nodeDevices = []
let pullingTimer
let renewTimer

/**
 * @typedef FetchPromise
 * @type {object}
 * @property {function} text - return raw response text
 * @property {function} json - return json-format response
 */

async function unsubscribeFromPullPointEvents(log, onvif_url) {
  const xmlToRenew = '\
    <SOAP-ENV:Envelope>\
      <SOAP-ENV:Body>\
        <tet:Unsubscribe/>\
      </SOAP-ENV:Body>\
    </SOAP-ENV:Envelope>'

  /** @type {FetchPromise} */
  const promise = await fetch(onvif_url, {
    method: 'POST',
    body: xmlToRenew
  })
  const xml = await promise.text()

  if (parser.validate(xml) !== true) {
    log.warn(`Bad ONVIF Renew message: ${xml}, skipping...`)
  }
}

function unsubscribeFromAllPullPointEvents(log, done = undefined) {
  if (renewTimer) { clearInterval(renewTimer) }
  if (pullingTimer) { clearInterval(pullingTimer) }

  const promises = nodeDevices.map(async device => {
    await unsubscribeFromPullPointEvents(log, device.onvif_url)
  })

  Promise.all(promises).then(() => {
    if (done) { done() }
  })

}

function renewSubscriptionToAllPullPointEvents(log, devices) {
  devices.map(async device => {
    await renewSubscriptionToPullPointEvents(log, device.onvif_url)
  })
}

async function renewSubscriptionToPullPointEvents(log, onvif_url) {
  const xmlToRenew = '\
    <SOAP-ENV:Envelope>\
      <SOAP-ENV:Body>\
        <tet:Renew>\
          <tet:TerminationTime>PT' + SUBSCRIPTION_TIME_IN_MINUTES + 'M</tet:TerminationTime>\
        </tet:Renew>\
      </SOAP-ENV:Body>\
    </SOAP-ENV:Envelope>'

  /** @type {FetchPromise} */
  const promise = await fetch(onvif_url, {
    method: 'POST',
    body: xmlToRenew
  })
  const xml = await promise.text()

  if (parser.validate(xml) !== true) {
    log.warn(`Bad ONVIF Renew message: ${xml}, skipping...`)
  }
}

async function subscribeToPullPointEvents(log, node, onvif_url) {
  const xmlToSubscribe = '\
    <SOAP-ENV:Envelope>\
      <SOAP-ENV:Body>\
        <tet:CreatePullPointSubscription>\
          <tet:InitialTerminationTime>PT' + SUBSCRIPTION_TIME_IN_MINUTES + 'M</tet:InitialTerminationTime>\
        </tet:CreatePullPointSubscription>\
      </SOAP-ENV:Body>\
    </SOAP-ENV:Envelope>'

  /** @type {FetchPromise} */
  const promise = await fetch(onvif_url, {
    method: 'POST',
    body: xmlToSubscribe
  })
  const xml = await promise.text()

  if (parser.validate(xml) !== true) {
    log.warn(`Bad ONVIF CreatePullPointSubscriptionRequest message: ${xml}, skipping...`)
    return
  }

  const data = parser.parse(xml, {
    ignoreNameSpace: true,
    ignoreAttributes: false,
    attrNodeName: 'attributes',
    attributeNamePrefix: ''
  })

  let address = null
  try {
    address = data.Envelope.Body.CreatePullPointSubscriptionResponse.SubscriptionReference.Address
  } catch (err) {
    log.error(err)
    return
  }

  await getCarNumbers(address, log, node)
  pullingTimer = setInterval(() => getCarNumbers(address, log, node), PULLING_TIMEOUT_IN_MILLISECONDS)
}

async function getCarNumbers(address, log, node) {
  const xmlToPull = '\
    <SOAP-ENV:Envelope>\
      <SOAP-ENV:Body>\
      <tet:PullMessages>\
        <tet:Timeout>PT' + XML_PULLING_TIMEOUT_IN_SECONDS + 'S</tet:Timeout>\
        <tet:MessageLimit>' + MESSAGE_LIMIT + '</tet:MessageLimit>\
      </tet:PullMessages>\
      </SOAP-ENV:Body>\
    </SOAP-ENV:Envelope>'

  /** @type {FetchPromise} */
  const promise = await fetch(address, {
    method: 'POST',
    body: xmlToPull
  })
  const xml = await promise.text()

  if (parser.validate(xml) !== true) {
    log.warn(`Bad ONVIF PullMessagesRequest message: ${xml}, skipping...`)
    return
  }

  const data = parser.parse(xml, {
    ignoreNameSpace: true,
    ignoreAttributes: false,
    attrNodeName: 'attributes',
    attributeNamePrefix: ''
  })

  const carNumbersContainer = []
  try {
    const error = !!data.Envelope.Body.Fault
    if (error) {
      log.error(error)
    } else {
      const PullMessagesResponse = data.Envelope.Body.PullMessagesResponse
      if (Object.prototype.hasOwnProperty.call(PullMessagesResponse, 'NotificationMessage')) {
        const notificationMessage = PullMessagesResponse.NotificationMessage
        if (Object.prototype.hasOwnProperty.call(notificationMessage, 'length')) {
          for (let i = 0; i < notificationMessage.length; i++) {
            carNumbersContainer.push(notificationMessage[i].Message.Message.Data.SimpleItem[1].attributes.Value)
          }
        } else {
          carNumbersContainer.push(notificationMessage.Message.Message.Data.SimpleItem[1].attributes.Value)
        }

        const event = { type: 'CAR NUMBER READ', device_addr: address, carNumbersContainer: carNumbersContainer }
        const msg = { payload: event }
        log.verbose(`Got new onvif event ${event.type} from ${event.device_addr}`)
        node.send(msg)
      } else {
        log.verbose('pull message response is empty')
      }
    }
  } catch (err) {
    log.error(err)
  }
}

async function getAllDevicesByThisController(db, controller) {
  const devicesUUIDs = await new Promise((resolve, reject) => {
    db.lrange(`lpr_by_controller:${controller}`, 0, -1, (err, res) => {
      if (err) {
        return reject(new Error(`Error getting pin users list: ${err}`))
      }
      resolve(res || [])
    })
  })

  const promises = devicesUUIDs.map(deviceUUID => {
    return new Promise((resolve, reject) => {
      db.hgetall(`lpr:${deviceUUID}`, (err, res) => {
        if (err) { reject(new Error(`Error reading lpr ${deviceUUID} data: ${err}`)); return }
        resolve(res)
      })
    })
  })

  return await Promise.all(promises) || []
}

function main(db, serial, log, node) {
  getAllDevicesByThisController(db, serial).then(devices => {
    nodeDevices = devices
    devices.map(device => {
      subscribeToPullPointEvents(log, node, device.onvif_url).then(()=>{}).catch(err => {
        log.error(err)
      })
    })
    renewTimer = setInterval(() => renewSubscriptionToAllPullPointEvents(log, devices), SUBSCRIPTION_TIME_IN_MINUTES * 1000)
  })
}

function onvifListener(RED) {
  function startListener(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this

    /** @type {CommonConfig} */
    const config = node.context().global.skdConfig

    const log = node.context().global.getLogger('EXECUTOR.ONVIF_LISTENER')
    const mainDb_ = redis.createClient(config.redis_main)
    // const hwTopic = '/'  + config.serial + config.onvif_events_topic
    // const apiTopic = config.api_access_topic
    const eventsTopic = '/' + config.serial + config.audit_events_topic

    mainDb_.on('error', err => { log.error(`Redis main db error: ${err}`) })

    const client = mqtt.connect(config.mqtt_server)
    node.status({ fill: 'yellow', shape: 'ring', text: 'disconnected' })

    client.on('error', err => { log.error(`Error connecting to mqtt client: ${err}`) })

    client.on('connect', () => {
      log.info(`Successfully connected to MQTT`)

      client.subscribe(eventsTopic, { qos: 2 }, err => {
        if (err) { log.error(`Error subscribing to events/audit: ${err}`); return }
        node.status({ fill: 'green', shape: 'dot', text: 'connected' })
      })
    })

    client.on('message', (_topic, message) => {
      try {
        const event = JSON.parse(message)
        log.verbose('!!!!')
        log.verbose(event)

        if (event.object_type === 'lpr') {
          switch (event.reason) {
            case 'CREATE':
            case 'MODIFY_DATA':
            case 'DELETE':
              unsubscribeFromAllPullPointEvents(log)
              main(mainDb_, config.serial, log, node)
              break
          }
        }
      } catch (err) {
        log.error(`Error parsing event (${message}): ${err.message}`)
      }
    })

    main(mainDb_, config.serial, log, node)

    // Cleanup on close
    node.on('close', done => {
      mainDb_.quit()
      client.end()
      unsubscribeFromAllPullPointEvents(log, done)
    })
  }

  RED.nodes.registerType('skd-onvif-listener', startListener)
}

module.exports = onvifListener
