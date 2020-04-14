// const intel = require('intel')
const genUuid = require('uuid/v1')
const path = require('path')
const ONVIF = require(path.join(__dirname, './onvif-common'))

// const log = intel.getLogger('REST.ONVIF.PULL_POINT')
let PULL_POINTS = {}
let TIMER = null

class PullPoint {
  constructor(id, expire) {
    this.id_ = id
    this.expire_ = expire
  }

  get id() { return this.id_ }
  get expire() { return this.expire_ }
  set expire(value) { this.expire_ = value }

  expired() { return Date.now() > this.expire_*1000 }
}

class OnvifPullPointManager {
  static createNew() {
    const id = genUuid()
    const now = Math.round(Date.now()/1000)
    const expire = now + ONVIF.PULL_POINT_TIMEOUT_SEC
    const pullPoint = new PullPoint(id, expire)
    PULL_POINTS[id] = pullPoint

    if (!TIMER) { TIMER = setInterval(() => OnvifPullPointManager.removeExpiredPoints(), 60000) }

    return pullPoint
  }

  static remove(id) {
    delete PULL_POINTS[id]
    if (!Object.keys().length) { clearInterval(TIMER); TIMER = null }
  }

  static removeExpiredPoints() {
    Object.keys(PULL_POINTS).forEach(id => {
      const point = PULL_POINTS[id]
      if (point.expired()) { delete PULL_POINTS[id] }
    })

    if (!Object.keys(PULL_POINTS).length) { clearInterval(TIMER); TIMER = null }
  }
}

process.on('SkdClose', () => { clearInterval(TIMER); PULL_POINTS = {} })

module.exports = OnvifPullPointManager
