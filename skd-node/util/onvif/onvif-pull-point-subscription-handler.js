const intel = require('intel')
const path = require('path')
const ONVIF = require(path.join(__dirname, './onvif-common'))
const OnvifPullPointManager = require(path.join(__dirname, './onvif-pull-point-manager'))
const { DateTime, Duration, FixedOffsetZone } = require('luxon')

const log = intel.getLogger('REST.ONVIF.PULL_POINT')
let OnvifHandler = null

class OnvifPullPointSubscriptionHandler {
  static register(IOnvifHandler, service) {
    OnvifHandler = IOnvifHandler
    const methods = ['Unsubscribe', 'PullMessages', 'SetSynchronizationPoint', 'Renew']
    methods.forEach(method => service[method] = OnvifPullPointSubscriptionHandler[method])
  }

  static addSoapHeader(methodName) {
    switch (methodName) {
      case 'PullMessages': return { Action: {
          attributes: { xmlns: ONVIF.WSDL_ADDRESSING_URL },
          '$value': 'http://www.onvif.org/ver10/events/wsdl/PullPointSubscription/PullMessagesResponse'
        }}
      case 'SetSynchronizationPoint': return { Action: {
          attributes: { xmlns: ONVIF.WSDL_ADDRESSING_URL },
          '$value': 'http://www.onvif.org/ver10/events/wsdl/PullPointSubscription/SetSynchronizationPointResponse'
        }}
      case 'Renew': return { Action: {
          attributes: { xmlns: ONVIF.WSDL_ADDRESSING_URL },
          '$value': 'http://docs.oasis-open.org/wsn/bw-2/SubscriptionManager/RenewResponse'
        }}
      case 'Unsubscribe': return { Action: {
        attributes: { xmlns: ONVIF.WSDL_ADDRESSING_URL },
        '$value': 'http://docs.oasis-open.org/wsn/bw-2/SubscriptionManager/UnsubscribeResponse'
      }}
    }

    return null
  }

  static async PullMessages(args, _cb, header) {
    const id = typeof header.PullPointId === 'object' ? header.PullPointId['$value'] : header.PullPointId
    const point = OnvifPullPointManager.get(id)
    const timeout = Duration.fromISO(args.Timeout)
    let limit = typeof args.MessageLimit === 'number' ? args.MessageLimit : Number.parseInt(args.MessageLimit)
    if (!limit || Number.isNaN(limit)) { limit = 1 }

    log.debug(`Got pull messages request for pull point ${id} with timeout ${timeout.toString()} and limit ${limit}`)

    if (!id) {
      return new Promise(resolve => {
        setTimeout(() => resolve({
          attributes: { xmlns: ONVIF.WSDL_ONVIF_EVENTS },
          CurrentTime: DateTime.utc().toISO(),
          TerminationTime: DateTime.utc().toISO()
        }), timeout.as('milliseconds'))
      })
    }

    const stop = DateTime.local().setZone(FixedOffsetZone.instance(process.env.TZ_OFFSET)).plus(timeout)
    // Wait for events if no pending ones. Ignore if timeout is inadequate
    while (timeout.as('hours') < 1 && !point.queue_length && stop > DateTime.local().setZone(FixedOffsetZone.instance(process.env.TZ_OFFSET))) {
      await new Promise(resolve => {
        setTimeout(() => resolve(), 1000)
      })
    }

    // Get pending events from pull point
    const ret = {
      attributes: { xmlns: ONVIF.WSDL_ONVIF_EVENTS },
      CurrentTime: DateTime.utc().toISO(),
      TerminationTime: DateTime.fromSeconds(point.expire).toUTC().toISO()
    }

    const events = []
    for (let i = 0; i < limit && i < point.queue_length; ++i) {
      events.push(point.popEvent())
    }

    if (events.length) {
      ret.NotificationMessage = events.map(event => {
        const isFault = event.error_code && event.error_code > 1000 && event.error_code < 2000
        return {
          attributes: { xmlns: ONVIF.WSBN_URL, 'xmlns:wsa': ONVIF.WSDL_ADDRESSING_URL, 'xmlns:tns1': ONVIF.WSDL_ONVIF_TOPICS },
          SubscriptionReference: {
            'wsa:Address': OnvifHandler.generateXAddr('pull_point_subscription'),
            'wsa:ReferenceParameters': { 'PullPointId': point.id }
          },
          Topic: {
            attributes: { Dialect: ONVIF.WSBN_ONVIF_TOPIC_DIALECT_CONCRETE_SET_URL, 'xmlns:tmk': ONVIF.TRANSPORT_SECURITY_URL, },
            '$value': isFault ? 'tns1:Device/tmk:AccessControl/tmk:Fault' : 'tns1:Device/tmk:AccessControl/tmk:Accident'
          },
          Message: {
            Message: {
              attributes: { UtcTime: DateTime.fromMillis(event.timestamp).toUTC().toISO(), PropertyOperation: 'Initialized', xmlns: ONVIF.WSDL_ONVIF_SCHEMA },
              Source: '',
              Key: '',
              Data: { SimpleItem: [
                { attributes: { Name: 'Name', Value: event.reason } },
                { attributes: { Name: 'Comment', Value: '' } },
                { attributes: { Name: 'Place', Value: `Контроллер ${event.controller}${isFault ? (' устройство ' + event.source) : '' }` } },
              ] }
            }
          }
        }
      })
    }

    // A keep-alive
    const afterTimeout = DateTime.utc().plus(timeout)
    if (point.expire < afterTimeout.toSeconds()) {
      point.expire = afterTimeout.plus({ seconds: 30 }).toSeconds()
      ret.TerminationTime = DateTime.fromSeconds(point.expire).toUTC().toISO()
    }

    return ret
  }

  static SetSynchronizationPoint() {
    return { attributes: { xmlns: ONVIF.WSDL_ONVIF_EVENTS } }
  }

  static Renew(args, _cb, header) {
    const prop = header.PullPointId
    const id = typeof prop === 'object' ? prop['$value'] : prop

    let expire = null
    const now = DateTime.utc()
    if (args && args.TerminationTime) {
      const dt = DateTime.fromISO(args.TerminationTime)
      if (dt.isValid) {
        expire = dt.toSeconds()
      } else {
        const duration = Duration.fromISO(args.TerminationTime)
        if (duration.isValid) {
          expire = now.plus(duration).toSeconds()
        }
      }
    }

    const point = OnvifPullPointManager.get(id)
    if (point && expire) { point.expire = expire }

    return {
      attributes: { xmlns: ONVIF.WSBN_URL },
      TerminationTime: point ? DateTime.fromSeconds(point.expire).toUTC().toISO() : now.toISO(),
      CurrentTime: now.toISO()
    }
  }

  static Unsubscribe(_args, _cb, header) {
    const prop = header.PullPointId
    const id = typeof prop === 'object' ? prop['$value'] : prop

    log.info(`Removing pull point ${id}`)
    OnvifPullPointManager.remove(id)
    return { attributes: { xmlns: ONVIF.WSBN_URL } }
  }
}

module.exports = OnvifPullPointSubscriptionHandler
