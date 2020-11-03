const parser = require('fast-xml-parser')
const fetch = require('node-fetch');
const redis = require('redis')

const SUBSCRIPTION_TIME_IN_MINUTES = 60
const PULLING_TIMEOUT_IN_MILLISECONDS = 20000
const XML_PULLING_TIMEOUT_IN_SECONDS = PULLING_TIMEOUT_IN_MILLISECONDS / 1000
const MESSAGE_LIMIT = 100
let node_devices = []

async function unsubscribeFromPullPointEvents(log, onvif_url) {
  const xmlToRenew = '\
    <SOAP-ENV:Envelope>\
      <SOAP-ENV:Body>\
        <tet:Unsubscribe/>\
      </SOAP-ENV:Body>\
    </SOAP-ENV:Envelope>'

  const promise = await fetch(onvif_url, {
    method: 'POST',
    body: xmlToRenew
  })
  const xml = await promise.text()

  if (parser.validate(xml) !== true) {
    log.warn(`Bad ONVIF Renew message: ${xml}, skipping...`)
  }
}

function unsubscribeFromAllPullPointEvents(log, done) {
  node_devices.map(async device => {
    await unsubscribeFromPullPointEvents(log, device.onvif_url)
  })
  done()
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
  setInterval(() => getCarNumbers(address, log, node), PULLING_TIMEOUT_IN_MILLISECONDS)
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

  log.verbose('data PR')
  log.verbose(data)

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

function onvifListener(RED) {
  function startListener(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const log = node.context().global.getLogger('EXECUTOR.ONVIF_LISTENER')
    const config = node.context().global.skdConfig
    const mainDb_ = redis.createClient(config.redis_main)
    mainDb_.on('error', err => { log.error(`Redis main db error: ${err}`) })

    getAllDevicesByThisController(mainDb_, config.serial).then(devices => {
      node_devices = devices
      devices.map(device => {
        subscribeToPullPointEvents(log, node, device.onvif_url).then(()=>{}).catch(err => {
          log.error(err)
        })
      })
      setInterval(() => renewSubscriptionToAllPullPointEvents(log, devices), SUBSCRIPTION_TIME_IN_MINUTES * 1000)
    })
    // const hwTopic = '/'  + config.serial + config.onvif_events_topic
    // const apiTopic = config.api_access_topic


    // Cleanup on close
    node.on('close', done => {
      unsubscribeFromAllPullPointEvents(log, done)
      mainDb_.quit()
    })
  }

  RED.nodes.registerType('skd-onvif-listener', startListener)
}

module.exports = onvifListener
