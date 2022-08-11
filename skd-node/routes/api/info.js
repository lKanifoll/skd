const router = require('express').Router()
const intel = require('intel')
const config = require('config')
const si = require('systeminformation')
const path = require('path')
const disk = require('diskusage-ng')
const os = require('os')
const VersionModel = require(path.join(__dirname, '../../nosql/version'))
const { DateTime, FixedOffsetZone } = require('luxon')
const configurator = require(path.join(__dirname, '../../util/configurator'))

router.get('/', async (_req, res) => {
  const log = intel.getLogger('REST.API.INFO.GET')

  log.debug('Getting controller info')

  const zone = FixedOffsetZone.instance(process.env.TZ_OFFSET)
  log.debug(`Current time zone: ${zone.name}`)

  try {
    /**
     * @typedef ServerInfo
     * @type {object}
     * @property {string} licence
     * @property {number} disk_total
     * @property {string} serial
     * @property {string} current_date_time_string
     * @property {number} memory_usage
     * @property {number} disk_usage
     * @property {number} memory_total
     * @property {number} current_time
     * @property {number} cpu_load
     * @property {number} uptime
     */

    /** @type {ServerInfo} */
    const ret = {
      serial: config.serial,
      current_time: Date.now(),
      current_date_time_string: DateTime.local().setZone(zone).toFormat('dd.MM.yyyy HH:mm:ss ZZ'),
      memory_usage: 0,
      memory_total: 0,
      cpu_load: 0,
      disk_usage: 0,
      disk_total: 0,
      uptime: os.uptime(),
      licence: configurator.is_basic_licence ? 'BASIC': 'ENTERPRISE'
    }

    let data = await si.mem()
    ret.memory_usage = Math.round(100*data.active/data.total)
    ret.memory_total = data.total

    data = await si.currentLoad()
    ret.cpu_load = Math.round(data.currentLoad)

    data = await si.cpu()
    ret.cpu_description = `${data.manufacturer} ${data.brand}`

    ret.version = await VersionModel.read()

    const info = await new Promise((resolve, reject) => {
      disk(process.cwd(), function (err, usage) {
        if (err) {
          reject(err)
        } else {
          resolve(usage)
        }
      })
    })
    ret.disk_total = info.total
    ret.disk_usage = Math.round((info.total - info.available)*100/info.total)

    res.status(200).json(ret)
  } catch (err) {
    const message = `Error getting server info: ${err.message}`
    log.error(message)
    res.status(500).json({ success: false, message })
  }
})

module.exports = router
