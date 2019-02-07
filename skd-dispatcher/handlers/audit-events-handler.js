const path = require('path')
const intel = require('intel')
const redis = require('redis')
const config = require('config')
const genUuid = require('uuid/v1')
const AbstractHandler = require(path.join(__dirname, './abstract-handler'))

const log = intel.getLogger('DISPATCHER.EVENT.AUDIT')
const db = redis.createClient(config.redis_journal)

db.on('error', err => { log.error(`Redis error: ${err}`) })

class AuditEventsHandler extends AbstractHandler {
  constructor() {
    super(arguments)
  }

  handleEvent(event) {
    log.debug(`New audit event ${JSON.stringify(event)}`)
    event.uuid = genUuid()
    db.multi()
      .hmset(`audit_event:${event.uuid}`, event, err => {
        if (err) { log.error(`Error writing event data to db: ${err}`) }
      })
      .zadd(`audit`, parseInt(event.timestamp), event.uuid, err => {
        if (err) { log.error(`Error adding event to db list: ${err}`) }
      })
      .exec((err, result) => {
        if (err) { log.error(`Error writing event to db: ${err}`) }
        else {
          for (let res of result) {
            if (res instanceof redis.RedisError) {
              log.error(`Error writing event to db: ${res}`)
            }
          }
        }
      })
  }
}

module.exports = AuditEventsHandler
