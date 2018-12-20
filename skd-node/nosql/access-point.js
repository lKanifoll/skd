/**
 * Device model module
 * @module nosql/access-point
 * @see module:nosql/access-point
 * @see module:nosql/device
 */

const intel = require('intel')
const redis = require('redis')
const config = require('config')
const uuid = require('uuid/v1')
const path = require('path')
const Util = require(path.join(__dirname, './util'))

const log = intel.getLogger('SERVER.MODEL.ACCESS_POINT')
const db = redis.createClient(config.redis_main)
db.on('error', err => log.error(`Redis error: ${err}`))

/** Class AccessPointModel represents access point */
class AccessPointModel {
  static readAll() {
    return new Promise((resolve, reject) => {
      let result = []
      Util.scan(db, '0', `access_point:*`, )
    })
  }
}

module.exports = AccessPointModel
