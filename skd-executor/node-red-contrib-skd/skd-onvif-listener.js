const parser = require('fast-xml-parser')
const http = require('http')
const redis = require('redis')
const mqtt = require('mqtt')
const genUuid = require('uuid/v1')

const SUBSCRIPTION_TIME_IN_MINUTES = 60
const PULLING_TIMEOUT_IN_MILLISECONDS = 3000
const XML_PULLING_TIMEOUT_IN_SECONDS = PULLING_TIMEOUT_IN_MILLISECONDS / 1000
const MESSAGE_LIMIT = 10
const LAST_CAR_NUMBER_STORAGE_TIME_IN_MILLISECONDS = 60 * 2000
const RVI = 'RVI'

let subscribePullAddresses = {}
let subErrors = {}
let nodeDevices = []
let devicesRenewIntervals = {}
let pullingIntervalsArray = {}
let lastCarNumbers = {}
let lastCarNumbersTimestamp = {}

/**
 *
 * @param {string} url
 * @param {string} data
 * @returns {Promise<string>}
 */
function request(url, data) {
  return new Promise((resolve, reject) => {
    let rawData = ''

    const req = http.request(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/soap+xml',
        'Content-Length': Buffer.byteLength(data) // is not optional param
      }
    }, response => {
      response.on('data', chunk => {
        rawData += chunk;
      })

      response.on('end', () => {
        if (response.statusCode === 200) {
          resolve(rawData)
        } else {
          reject(new Error(`Error request ${url} code: ${response.statusCode}`))
        }
      })
    })

    req.write(data)
    req.end()
    req.on('error', reject)
  })
}

async function unsubscribeFromPullPointEvents(log, pullAddress) {
  const xmlToUnsubscribe = '\
    <?xml version="1.0" encoding="UTF-8"?>\
    <SOAP-ENV:Envelope\
      xmlns:SOAP-ENV="http://www.w3.org/2003/05/soap-envelope"\
      xmlns:wsa="http://www.w3.org/2005/08/addressing"\
      xmlns:wsnt="http://docs.oasis-open.org/wsn/b-2">\
      <SOAP-ENV:Header>\
        <wsa:Action>http://docs.oasis-open.org/wsn/bw-2/SubscriptionManager/UnsubscribeRequest</wsa:Action>\
        <wsa:MessageID>uuid:' + genUuid() +'</wsa:MessageID>\
        <wsa:To>' + pullAddress + '</wsa:To>\
      </SOAP-ENV:Header>\
      <SOAP-ENV:Body>\
        <wsnt:Unsubscribe/>\
      </SOAP-ENV:Body>\
    </SOAP-ENV:Envelope>'

  try {
    const xml = await request(pullAddress, xmlToUnsubscribe)
    if (parser.validate(xml) !== true) {
      log.warn(`Bad ONVIF unsubscribe message: ${xml}, skipping...`)
      return
    }
    log.info(`Successfully unsubscribed from ${pullAddress}`)
  } catch (err) {
    log.error(`Error in unsubscribeFromPullPointEvents -> ${err}`)
  }
}

function unsubscribeFromAllPullPointEvents(log, done = undefined) {
  for (const url in devicesRenewIntervals) { clearInterval(devicesRenewIntervals[url]) }
  devicesRenewIntervals = {}

  for (const url in pullingIntervalsArray) { clearInterval(pullingIntervalsArray[url]) }
  pullingIntervalsArray = {}

  const promises = Object.values(subscribePullAddresses).map(async url => {
    await unsubscribeFromPullPointEvents(log, url)
  })

  Promise.all(promises).then(() => {
    if (done) { done() }
  }).catch(err => {
    log.error(`Error unsubscribeFromAllPullPointEvents -> Promise.all -> ${err}`)
  })
}

async function subscribeToPullPointEvents(log, node, device, db) {
  const additionalNamespaces = device.type === RVI ?
    'xmlns:wsnt="http://docs.oasis-open.org/wsn/b-2"'
    :
    'xmlns:tns1="http://www.onvif.org/ver10/topics"'

  const filter = device.type === RVI ?
    '<wsnt:TopicExpression Dialect="http://docs.oasis-open.org/wsn/t-1/TopicExpression/Simple">tnsaxis:CameraApplicationPlatform/LPR</wsnt:TopicExpression>\
    <wsnt:MessageContent Dialect="http://www.onvif.org/ver10/tev/messageContentFilter/ItemFilter">boolean(//tt:SimpleItem[@Name="text"])</wsnt:MessageContent>'
    :
    '<wsnt:TopicExpression Dialect="http://www.onvif.org/ver10/tev/topicExpression/ConcreteSet">tns1:RuleEngine/Recognition/LicensePlate</wsnt:TopicExpression>\
    <wsnt:MessageContent Dialect="http://www.onvif.org/ver10/tev/messageContentFilter/ItemFilter">boolean(//tt:ElementItem[@Name="LicensePlateInfo"])</wsnt:MessageContent>' // ONVIF TODO testing in ONVIF camera !!!

  const onvif_url = device.onvif_url

  const xmlToSubscribe = '\
    <?xml version="1.0" encoding="UTF-8"?>\
    <SOAP-ENV:Envelope\
      xmlns:SOAP-ENV="http://www.w3.org/2003/05/soap-envelope"\
      xmlns:wsa="http://www.w3.org/2005/08/addressing"' + additionalNamespaces + '\
      xmlns:tet="http://www.onvif.org/ver10/events/wsdl">\
      <SOAP-ENV:Header>\
        <wsa:Action>http://www.onvif.org/ver10/events/wsdl/EventPortType/CreatePullPointSubscriptionRequest</wsa:Action>\
        <wsa:MessageID>uuid:' + genUuid() +'</wsa:MessageID>\
        <wsa:To>' + onvif_url + '</wsa:To>\
      </SOAP-ENV:Header>\
      <SOAP-ENV:Body>\
        <tet:CreatePullPointSubscription>\
          <tet:Filter>' + filter + '</tet:Filter>\
          <tet:InitialTerminationTime>PT' + SUBSCRIPTION_TIME_IN_MINUTES + 'M</tet:InitialTerminationTime>\
        </tet:CreatePullPointSubscription>\
      </SOAP-ENV:Body>\
    </SOAP-ENV:Envelope>'

  let xml
  try {
    xml = await request(onvif_url, xmlToSubscribe)
    if (parser.validate(xml) !== true) {
      log.warn(`Bad ONVIF CreatePullPointSubscriptionRequest message: ${xml}, skipping...`)
      return
    }
    log.info(`Successfully subscribed to ${onvif_url}`)
  } catch (err) {
    log.error(`Error in subscribeToPullPointEvents -> ${err.message}`)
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
    address = data.Envelope.Body.CreatePullPointSubscriptionResponse.SubscriptionReference.Address // for RVI and ONVIF is the same
  } catch (err) {
    log.error(`Error in subscribeToPullPointEvents -> try -> ${err}`)
    return
  }

  subscribePullAddresses[onvif_url] = address
  devicesRenewIntervals[onvif_url] = setInterval(() => renewSubscriptionToPullPointEvents(log, address), SUBSCRIPTION_TIME_IN_MINUTES * 1000)

  subErrors[onvif_url] = 0
  await getCarNumbers(address, log, node, device, db, onvif_url)

  if (!pullingIntervalsArray[onvif_url]) {
    pullingIntervalsArray[onvif_url] = setInterval(() => {
      if (subErrors[onvif_url] < 10) {
        getCarNumbers(address, log, node, device, db, onvif_url)
      } else {
        unsubscribeFromPullPointEvents(log, subscribePullAddresses[onvif_url])
          .finally(() => subscribeToPullPointEvents(log, node, device, db))
          .catch(err => log.error(`Error resubscribing to pull point for ${onvif_url}: ${err}`))
      }
    }, PULLING_TIMEOUT_IN_MILLISECONDS)
  }
}

async function getPointByLPR(uuid, db) {
  const pointUUID = await new Promise((resolve, reject) => {
    db.get(`access_point_by_lpr:${uuid}`, (err, res) => {
      if (err) { return reject(new Error(`Error reading access point by LPR from db: ${err}`)) }
      resolve(res)
    })
  })

  if (pointUUID) {
    return await new Promise((resolve, reject) => {
      db.hgetall(`access_point:${pointUUID}`, (err, res) => {
        if (err) { return reject(new Error(`Error reading access point params from db: ${err}`)) }
        resolve(res)
      })
    })
  } else { return null }
}

async function getUserUuidByCarNumber(carNumber, db) {
  const userUUID = await new Promise((resolve, reject) => {
    db.lrange(`staff_by_car_number:${carNumber}`, 0, -1, (err, res) => {
      if (err) { return reject(new Error(`Error reading staff by car number from db: ${err}`)) }
      resolve(res || [])
    })
  })

  if (userUUID && userUUID.length) { return userUUID[0] }
  else { return '' }
}

function getCarNumberFromItemByDeviceType(item, deviceType) {
  if (deviceType === RVI) {
    return item.attributes.Value
  } else {
    return item.PlateNumber
  }
}

function carNumberItemHandler(Item, deviceType) {
  const topic = deviceType === RVI ? 'text' : 'LicensePlateInfo'

  if (Array.isArray(Item)) {
    for (const item of Item) {
      if (item.attributes.Name === topic) {
        return getCarNumberFromItemByDeviceType(item, deviceType)
      }
    }
  } else if (Item.attributes.Name === topic) {
    return getCarNumberFromItemByDeviceType(Item, deviceType)
  } else {
    throw new Error(`Got ${deviceType} pull response do not contained expected value of car number`)
  }
}

async function getCarNumbers(address, log, node, device, db, url) {
  const xmlToPull = '\
    <?xml version="1.0" encoding="UTF-8"?>\
    <SOAP-ENV:Envelope\
      xmlns:SOAP-ENV="http://www.w3.org/2003/05/soap-envelope"\
      xmlns:wsa="http://www.w3.org/2005/08/addressing"\
      xmlns:tet="http://www.onvif.org/ver10/events/wsdl">\
      <SOAP-ENV:Header>\
        <wsa:Action>http://www.onvif.org/ver10/events/wsdl/PullPointSubscription/PullMessagesRequest</wsa:Action>\
        <wsa:MessageID>uuid:' + genUuid() +'</wsa:MessageID>\
        <wsa:To>' + address + '</wsa:To>\
      </SOAP-ENV:Header>\
      <SOAP-ENV:Body>\
      <tet:PullMessages>\
        <tet:Timeout>PT' + XML_PULLING_TIMEOUT_IN_SECONDS + 'S</tet:Timeout>\
        <tet:MessageLimit>' + MESSAGE_LIMIT + '</tet:MessageLimit>\
      </tet:PullMessages>\
      </SOAP-ENV:Body>\
    </SOAP-ENV:Envelope>'

  let xml
  try {
    xml = await request(address, xmlToPull)
    if (parser.validate(xml) !== true) {
      log.warn(`Bad ONVIF PullMessagesRequest message: ${xml}, skipping...`)
      return
    }
  } catch (err) {
    ++subErrors[url]
    log.error(`Error in getCarNumbers -> ${err.message}`)
    return
  }

  const data = parser.parse(xml, {
    ignoreNameSpace: true,
    ignoreAttributes: false,
    attrNodeName: 'attributes',
    attributeNamePrefix: ''
  })

  try {
    const error = !!data.Envelope.Body.Fault
    if (error) {
      log.error(`Error in getCarNumbers -> try -> if (error) -> ${data.Envelope.Body.Fault}`)
    } else {
      let car_number
      let currentStamp = 0

      const sourceUrl = device.onvif_url
      const PullMessagesResponse = data.Envelope.Body.PullMessagesResponse
      const currentTime = new Date(PullMessagesResponse.CurrentTime)
      const terminationTime = new Date(PullMessagesResponse.TerminationTime)

      if (currentTime && terminationTime && (terminationTime - currentTime > 0)) {
        if (devicesRenewIntervals[sourceUrl]) {
          clearInterval(devicesRenewIntervals[sourceUrl])
        }
        devicesRenewIntervals[sourceUrl] = setInterval(() => renewSubscriptionToPullPointEvents(log, address), terminationTime - currentTime)
      }

      if ('NotificationMessage' in PullMessagesResponse) {
        const notificationMessage = PullMessagesResponse.NotificationMessage
        if (Array.isArray(notificationMessage)) {
          for (let i = 0; i < notificationMessage.length; i++) {
            const notificationTime = new Date(notificationMessage[i].Message.Message.attributes.UtcTime)
            if (currentStamp < notificationTime) {
              currentStamp = notificationTime
              const Item = device.type === RVI ? notificationMessage[i].Message.Message.Data.SimpleItem : notificationMessage[i].Message.Message.Data.ElementItem
              car_number = carNumberItemHandler(Item, device.type)
            }
          }
        } else {
          const Item = device.type === RVI ? notificationMessage.Message.Message.Data.SimpleItem : notificationMessage.Message.Message.Data.ElementItem
          car_number = carNumberItemHandler(Item, device.type)
        }

        const onvif_url = device.onvif_url

        if (
            lastCarNumbers[onvif_url] &&
            lastCarNumbers[onvif_url] === car_number &&
            (new Date() - lastCarNumbersTimestamp[onvif_url]) < LAST_CAR_NUMBER_STORAGE_TIME_IN_MILLISECONDS
        ) {
          return
        }

        lastCarNumbers[onvif_url] = car_number
        lastCarNumbersTimestamp[onvif_url] = new Date()
        const access_point = await getPointByLPR(device.uuid, db)

        const event = {
          type: 'CAR NUMBER READ',
          identification_method: getIdentificationMethod(device.uuid, access_point),
          device_uuid: device.uuid,
          car_number: car_number,
          access_point_uuid: access_point.uuid,
          user_uuid: await getUserUuidByCarNumber(car_number, db)
        }
        const msg = { payload: event }
        log.debug(`Got new onvif event ${event.type} from ${address}`)
        node.send(msg)
      } else {
        log.info('pull message response is empty')
      }
    }
  } catch (err) {
    log.error(`Error in getCarNumbers -> try -> catch -> ${err}`)
  }
}

function getIdentificationMethod(device_uuid, access_point) {
  if (!access_point) { return 'lpr' }

  if (access_point.side_a_lpr === device_uuid) { return access_point.side_a_identification_method }
  else { return access_point.side_b_identification_method }
}

async function getAllDevicesByThisController(db, controller) {
  const devicesUUIDs = await new Promise((resolve, reject) => {
    db.lrange('lpr_all', 0, -1, (err, res) => {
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

  const allLPRs = (await Promise.all(promises) || [])

  const barriersReadersWithControllerSerial = [
    'side_a_reader',
    'side_a_sensor',
    'up_lock',
    'side_b_sensor',
    'side_b_reader',
    'down_lock'
  ]
  const resLPRs = []
  for (const lpr of allLPRs) {
    const link_to_access_point_uuid = await new Promise((resolve, reject) => {
      db.get(`access_point_by_lpr:${lpr.uuid}`, (err, res) => {
        if (err) { return reject(new Error(`Error reading access point by LPR from db: ${err}`)) }
        else { resolve(res ? res : undefined) }
      })
    })

    if (!link_to_access_point_uuid) { continue }

    const accessPoint = await new Promise((resolve, reject) => {
      db.hgetall(`access_point:${link_to_access_point_uuid}`, (err, res) => {
        if (err) {
          reject(new Error(`Error reading access point ${link_to_access_point_uuid} data: ${err}`));
          return
        }
        resolve(res)
      })
    })
    if (!accessPoint) { continue }

    for (const device of barriersReadersWithControllerSerial) {
      const currentDevice = accessPoint[device]
      if (!currentDevice) { continue }

      const multi = db.multi()
      multi.select(1)


      let deviceControllerSerial
      const uuid = currentDevice.substr(0, currentDevice.indexOf(':'))
      multi.hget(`device:${uuid}`, 'controller',  (err, res) => {
        if (!err && res) { deviceControllerSerial = res }
      })
      multi.select(0)
      await new Promise((resolve, reject) => {
        multi.exec(err => {
          if (err) { return reject(new Error(`Error getting device data from db: ${err}`)) }
          resolve()
        })
      })

      if (deviceControllerSerial === controller) {
        resLPRs.push(lpr)
        break
      }
    }
  }

  return resLPRs
}

function main(db, serial, log, node) {
  getAllDevicesByThisController(db, serial).then(devices => {
    log.info(`Onvif connect to ${devices.length} LPRs`)
    const devicesUrls = {}
    nodeDevices = []
    subscribePullAddresses = {}
    devices.forEach(device => { // test for bad writes in DB
      if (!devicesUrls[device.onvif_url]) {
        nodeDevices.push(device)
        devicesUrls[device.onvif_url] = nodeDevices.length
      }
    })

    devices.forEach(device => {
      subscribeToPullPointEvents(log, node, device, db).catch(err => {
        log.error(`Error in getAllDevicesByThisController -> subscribeToPullPointEvents -> ${err}`)
      })
    })
  })
}

// const EventEmitter = require('events')

class CarNumbersListener {

  constructor(device, db, node, log) {
    // super()

    this.device_ = device
    this.db_ = db
    this.node_ = node
    this.log_ = log
    this.disconnect_ = false
    this.connnected_ = false

    this.subAddress_
  }

  async start() {
    this.disconnect_ = false

    while (!this.disconnect_) {
      try {
        if (!this.connnected_) {
          await this.subscribeToPullPointEvents()
        }
      } catch (err) {
        this.log_.error(`Error subscribing on pull point events: ${err.message}`)
      }
    }

    await this.unsubscribeFromPullPointEvents()
  }

  release() {
    this.disconnect_ = true
  }

  async subscribeToPullPointEvents() {
    const additionalNamespaces = this.device_.type === RVI ?
      'xmlns:wsnt="http://docs.oasis-open.org/wsn/b-2"'
      :
      'xmlns:tns1="http://www.onvif.org/ver10/topics"'

    const filter = this.device_.type === RVI ?
      '<wsnt:TopicExpression Dialect="http://docs.oasis-open.org/wsn/t-1/TopicExpression/Simple">tnsaxis:CameraApplicationPlatform/LPR</wsnt:TopicExpression>\
      <wsnt:MessageContent Dialect="http://www.onvif.org/ver10/tev/messageContentFilter/ItemFilter">boolean(//tt:SimpleItem[@Name="text"])</wsnt:MessageContent>'
      :
      '<wsnt:TopicExpression Dialect="http://www.onvif.org/ver10/tev/topicExpression/ConcreteSet">tns1:RuleEngine/Recognition/LicensePlate</wsnt:TopicExpression>\
      <wsnt:MessageContent Dialect="http://www.onvif.org/ver10/tev/messageContentFilter/ItemFilter">boolean(//tt:ElementItem[@Name="LicensePlateInfo"])</wsnt:MessageContent>' // ONVIF TODO testing in ONVIF camera !!!

    const onvifUrl = this.device_.onvifUrl

    const xmlToSubscribe = '\
      <?xml version="1.0" encoding="UTF-8"?>\
      <SOAP-ENV:Envelope\
        xmlns:SOAP-ENV="http://www.w3.org/2003/05/soap-envelope"\
        xmlns:wsa="http://www.w3.org/2005/08/addressing"' + additionalNamespaces + '\
        xmlns:tet="http://www.onvif.org/ver10/events/wsdl">\
        <SOAP-ENV:Header>\
          <wsa:Action>http://www.onvif.org/ver10/events/wsdl/EventPortType/CreatePullPointSubscriptionRequest</wsa:Action>\
          <wsa:MessageID>uuid:' + genUuid() +'</wsa:MessageID>\
          <wsa:To>' + onvifUrl + '</wsa:To>\
        </SOAP-ENV:Header>\
        <SOAP-ENV:Body>\
          <tet:CreatePullPointSubscription>\
            <tet:Filter>' + filter + '</tet:Filter>\
            <tet:InitialTerminationTime>PT' + SUBSCRIPTION_TIME_IN_MINUTES + 'M</tet:InitialTerminationTime>\
          </tet:CreatePullPointSubscription>\
        </SOAP-ENV:Body>\
      </SOAP-ENV:Envelope>'

    const xml = await request(onvifUrl, xmlToSubscribe)
    if (parser.validate(xml) !== true) {
      throw new Error(`Bad ONVIF CreatePullPointSubscriptionRequest response message: ${xml}, skipping...`)
    }

    this.log_.info(`Successfully created pull point subscribtion to ${onvifUrl}`)

    const data = parser.parse(xml, {
      ignoreNameSpace: true,
      ignoreAttributes: false,
      attrNodeName: 'attributes',
      attributeNamePrefix: ''
    })

    const address = data.Envelope.Body.CreatePullPointSubscriptionResponse.SubscriptionReference.Address // for RVI and ONVIF is the same
    this.subAddress_ = address
    this.renewTimer_ = setInterval(() => this.renewSubscriptionToPullPointEvents(this.log_, address), SUBSCRIPTION_TIME_IN_MINUTES * 1000)

    subErrors[onvifUrl] = 0
    await getCarNumbers(address, this.log_, this.node_, this.device_, this.db_, onvifUrl)

    if (!pullingIntervalsArray[onvifUrl]) {
      pullingIntervalsArray[onvifUrl] = setInterval(() => {
        if (subErrors[onvifUrl] < 10) {
          getCarNumbers(address, this.log_, this.node_, this.device_, this.db_, onvifUrl)
        } else {
          unsubscribeFromPullPointEvents(this.log_, subscribePullAddresses[onvifUrl])
            .finally(() => subscribeToPullPointEvents(this.log_, this.node_, this.device_, this.db_))
            .catch(err => this.log_.error(`Error resubscribing to pull point for ${onvifUrl}: ${err}`))
        }
      }, PULLING_TIMEOUT_IN_MILLISECONDS)
    }
  }

  async renewSubscriptionToPullPointEvents(pullAddress) {
    const xmlToRenew = '\
      <?xml version="1.0" encoding="UTF-8"?>\
      <SOAP-ENV:Envelope\
        xmlns:SOAP-ENV="http://www.w3.org/2003/05/soap-envelope"\
        xmlns:wsnt="http://docs.oasis-open.org/wsn/b-2"\
        xmlns:wsa="http://www.w3.org/2005/08/addressing">\
        <SOAP-ENV:Header>\
          <wsa:Action>http://docs.oasis-open.org/wsn/bw-2/SubscriptionManager/RenewRequest</wsa:Action>\
          <wsa:MessageID>uuid:' + genUuid() +'</wsa:MessageID>\
          <wsa:To>' + pullAddress + '</wsa:To>\
        </SOAP-ENV:Header>\
        <SOAP-ENV:Body>\
          <wsnt:Renew>\
            <wsnt:TerminationTime>PT' + SUBSCRIPTION_TIME_IN_MINUTES + 'M</wsnt:TerminationTime>\
          </wsnt:Renew>\
        </SOAP-ENV:Body>\
      </SOAP-ENV:Envelope>'

    try {
      const xml = await request(pullAddress, xmlToRenew)
      if (parser.validate(xml) !== true) {
        this.log_.warn(`Bad ONVIF Renew message: ${xml}, skipping...`)
        return
      }
      this.log_.info(`Successfully renew subscription to ${pullAddress}`)
    } catch (err) {
      this.log_.error(`Error in renewSubscriptionToPullPointEvents -> ${err}`)
    }
  }
}

function onvifListener(RED) {
  function startListener(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this

    /** @type {ExecutorConfig} */
    const config = node.context().global.skdConfig

    const log = node.context().global.getLogger('EXECUTOR.ONVIF_LISTENER')
    const mainDb_ = redis.createClient(config.redis_main)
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
        const event = JSON.parse(message.toString())

        if (event.object_type === 'lpr') {
          switch (event.reason) {
            case 'CREATE':
            case 'MODIFY_DATA':
            case 'DELETE':
              log.info(`Onvif LPR ${event.reason} event`)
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
