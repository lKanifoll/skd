const router = require('express').Router()
const ct = require('countries-and-timezones')
const fs = require('fs')
const { exec } = require('child_process')
const intel = require('intel')
const { v1: genUuid } = require('uuid')
const path = require('path')
const configurator = require(path.join(__dirname, '../../util/configurator'))
const { DateTime } = require('luxon')
const AccessEventModel = require('../../nosql/access-event')
const AuditEventModel = require('../../nosql/audit-event')
const NotificationEventModel = require('../../nosql/notification-event')
const net = require('net');


let tz = ct.getAllTimezones()
const log = intel.getLogger('REST.API.DATE_TIME')

// Read timezones
exec('timedatectl list-timezones', (err, stdout) => {
  if (err) {
    log.error(`Error getting timezones: ${err.message}`)
    tz = ct.getAllTimezones()
    return
  }

  tz = {}
  stdout.split('\n').forEach(str => {
    const name = str.trim()
    const dt = DateTime.local().setZone(name)
    if (name && dt.isValid && dt.zone.isValid) {
      tz[name] = {
        name: name,
        offset: dt.zone.offset(dt.toMillis()),
        offsetStr: dt.zone.offsetName(dt.toMillis(), { format: 'short' })
      }
    }
  })
})

/**
 * Get current date/time and timezone
 */
router.get('/', (_req, res) => {
  fs.readFile('/etc/timezone', (err, tzData) => {
    if (err) {
      log.error(`Error getting current timezone from '/etc/timezone': ${err.message}`)
      res.status(500).json({ success: false, message: err.message })
      return
    }

    log.verbose(`Getting NTP status...`)
    exec('systemctl status systemd-timesyncd.service', (err, status) => {
      if (err) {
        log.verbose(`NTP off`)
        res.status(200).json({ ntp: false, timestamp: Date.now(), timezone: tzData.toString().trim() })
        return
      }

      log.verbose(`NTP on ${status.toString()}`)

      fs.readFile('/etc/systemd/timesyncd.conf', (err, ntpDataBuff) => {
        if (err) {
          log.error(`Error getting ntp configuration: ${err.message}, stderr: ${err}`)
          res.status(500).json({ success: false, message: err.message })
          return
        }

        // Get NTP server and port
        const ntpData = ntpDataBuff.toString()
        log.verbose(`NTP config ${ntpData}`)
        const pos = ntpData.search(/^(NTP=)/m)
        if (pos !== -1) {
          const srv = ntpData.substr(pos + 4).split('\n')[0]
          res.status(200).json({ ntp: true, ntp_server: srv ,timestamp: Date.now(), timezone: tzData.toString().trim() })
          return
        }

        res.status(200).json({ ntp: true, ntp_server: 'ntp.ubuntu.com', timestamp: Date.now(), timezone: tzData.toString().trim() })
      })
    }) // exec

  })
})

/**
 * Set current date/time and timezone
 */
router.post('/', async (req, res) => {
  if (Object.keys(tz).find(zone => zone.name === req.timezone) === undefined) {
    const message = 'Invalid timezone'
    log.error(`Error setting date/time: ${message}`)
    res.status(400).json({ success: false, message: message })
    return
  }

  if (req.body.ntp && !req.body.ntp_server) {
    const message = 'NTP server not specified'
    log.error(`Error setting date/time: ${message}`)
    res.status(400).json({ success: false, message: message })
  }

  const id = genUuid()
  const timer = setTimeout(() => {
    log.error(`Error setting date/time: Timeout expired`)
    configurator.removeHandler(id)
    res.status(500).json({ success: false, message: 'Internal timeout expired' })
  }, 10000)

  configurator.addHandler(id, async (reply) => {
    clearTimeout(timer)
    configurator.removeHandler(id)
    if (reply.success) {
      try {
        log.verbose('Actual date time setting start')
        await AccessEventModel.setActualDateTime()
        await AuditEventModel.setActualDateTime()
        await NotificationEventModel.setActualDateTime()
        log.verbose('Actual date time setting done')

      } catch(err) {
        log.error(`Error setting actual date time score ${err}`)
        res.status(400).json({ success: false, message: err.message})
        return
      }

      process.env.TZ_OFFSET = DateTime.local().setZone(req.body.timezone).offset
      res.status(200).json({ success: true, message: 'OK' })
    } else {
      log.error(`Error setting date/time: ${reply.message}`)
      res.status(500).json({ success: false, message: reply.message })
    }
  })
  const request = {
    type: 'DATE/TIME',
    req_id: id,
    ntp: req.body.ntp,
    timezone: req.body.timezone
  }

  if (req.body.ntp) {
    request.ntp_server = req.body.ntp_server
    const server = req.body.ntp_server
    const port = 123 // Default NTP server port
    const client = net.createConnection({ port: port, host: server }, () => {
      const message = Buffer.alloc(48) // Create a 48-byte buffer for the NTP request
      // Set the first byte as 0x1B to indicate a time request
      message[0] = 0x1B
      client.write(message)
    });

    client.on('data', () => {
      configurator.sendRequest(request)
      client.end()
    })

    client.on('error', (err) => {
      res.status(400).json({ success: false, message: `Ошибка подключения к ntp серверу: ${err.message}` })
    })

  } else {
    request.timestamp = req.body.timestamp
    configurator.sendRequest(request)
  }
})

/**
 * Get supported timezones
 */
router.get('/timezones', (_req, res) => {
  const ret = Object.keys(tz).map(key => {
    return {
      name: tz[key].name,
      offset: Number.parseInt(tz[key].offset, 10),
      offset_string: tz[key].offsetStr
    }
  })

  res.status(200).json(ret)
})

module.exports = router
