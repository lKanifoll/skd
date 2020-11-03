const parser = require('fast-xml-parser')
const fetch = require('node-fetch');

// TODO получить все урлы со всеми портами, на которых могут быть камеры

const SUBSCRIPTION_TIME_IN_MINUTES = 60
const PULLING_TIMEOUT_IN_MILLISECONDS = 20000
const XML_PULLING_TIMEOUT_IN_SECONDS = PULLING_TIMEOUT_IN_MILLISECONDS / 1000
const MESSAGE_LIMIT = 100

function unsubscribeFromPullPointEvents(done) {
  done()
}

async function renewSubscriptionToPullPointEvents() {

}

async function subscribeToPullPointEvents(log, node) {
  const xmlToSubscribe = '\
  <SOAP-ENV:Envelope>\
    <SOAP-ENV:Body>\
      <tet:CreatePullPointSubscription>\
        <tet:InitialTerminationTime>PT' + SUBSCRIPTION_TIME_IN_MINUTES + 'M</tet:InitialTerminationTime>\
      </tet:CreatePullPointSubscription>\
    </SOAP-ENV:Body>\
  </SOAP-ENV:Envelope>'

  const promise = await fetch('http://172.16.30.73:19006/onvif/device_service/', {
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

function onvifListener(RED) {
  function startListener(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)



    const node = this
    const log = node.context().global.getLogger('EXECUTOR.ONVIF_LISTENER')
    // const config = node.context().global.skdConfig
    // const hwTopic = '/'  + config.serial + config.onvif_events_topic
    // const apiTopic = config.api_access_topic
    //
    //

    subscribeToPullPointEvents(log, node).then(()=>{}).catch(err => {
      log.error(err)
    })


    // Cleanup on close
    node.on('close', done => {
      unsubscribeFromPullPointEvents(done)
    })
  }

  RED.nodes.registerType('skd-onvif-listener', startListener)
}

module.exports = onvifListener
