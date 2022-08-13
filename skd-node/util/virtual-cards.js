// const os = require("os")
// const config = require("config")
// const intel = require("intel")
// const dbManager = require('../util/redis-manager')
// const log = intel.getLogger('UTIL.VIRTUAL_CARDS')
// const db = dbManager.createConnection(config.redis_main, log)

class VirtualCards {

  /*static get VIRTUAL_CARD_PREFIX() {
    // TODO: проверять список кластера
    const list = os.networkInterfaces()
    const iface = Object.keys(list).find(name => name === config.network_iface_name)
    const eth0 = iface ? list[iface].find(data => data.family === 'IPv4' && data.address.indexOf('169.254.') !== 0) : null
    if (!eth0) {
      return
    }
    global.STRAZH_DEVICE_PREFIX = eth0.address.split(".").slice(-1).join()
  }*/

  static #createRandomBinary(size) {
    function randomDigit() {
      return Math.floor(Math.random() * Math.floor(2))
    }

    let binary = ""
    for (let i = 0; i < size; ++i) {
      binary += randomDigit()
    }
    return binary
  }

  static createVirtualWigand26() {
    return 66977792 + parseInt(VirtualCards.#createRandomBinary(17), 2)
  }

  static create() {
    // VirtualCards.#initDevicePrefix()
    return '12345'
  }

}

module.exports = VirtualCards