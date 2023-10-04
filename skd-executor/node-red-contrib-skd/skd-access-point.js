const redis = require('redis')
const validator = require('validator')

const FROM_BOOLEAN_TO_ENUM_MAP = { '0': 'NEVER' , '1': 'NOT_ENOUGH_PRIVILEGE'}

const EXT_PARAMS = [
  { name: 'close_timeout', default: 5, type: 'integer' },
  { name: 'remote_close_timeout', default: 5, type: 'integer' },
  { name: 'door_hold_timeout', default: 5, type: 'integer' },
  { name: 'apb_cancel_timeout', type: 'integer', default: 30 },
  { name: 'reader_activation_sound', default: true, type: 'boolean' },
  { name: 'reader_activation_light', default: true, type: 'boolean' },
  { name: 'pin_code', default: '', type: 'string' },
  { name: 'open_sensor_nc', default: true, type: 'boolean' },
  { name: 'barrier_up_lock_impulse', default: true, type: 'boolean' },
  { name: 'lock_impulse_time_ms', default: 1000, type: 'integer' },
  { name: 'barrier_has_auto_close', default: false, type: 'boolean' },
  { name: 'max_forbidden_attempts', default: 0, type: 'integer' },
  { name: 'bruteforce_block_timeout_min', default: 2, type: 'integer' },
  { name: 'disposable_forbidden_on_side_a', default: false, type: 'boolean' },
  { name: 'disposable_forbidden_on_side_b', default: false, type: 'boolean' },
  { name: 'offline_exit', default: false, type: 'boolean' },
  { name: 'offline_exit_from_side_a', default: false, type: 'boolean' },
  { name: 'duress_access_forbidden', default: false, type: 'boolean' },
  { name: 'on_guard_set_by_code_timeout_sec', default: 0, type: 'integer' },
  { name: 'access_multiplicity', default: 1, type: 'integer' },
  { name: 'external_access_confirmation', default: false, type: 'boolean' },
  { name: 'turnstile_block_timeout_ms', default: 500, type: 'integer' },
  { name: 'pin_code_additional_privilege', default: 0, type: 'integer' },
  { name: 'low_privilege_access_confirmation_wait_time', default: 20, type: 'integer' }
]
class AccessPointReader {
  constructor(config, log) {
    this.log_ = log
    this.serial_ = config.serial
    this.mainDb_ = redis.createClient(config.redis_main)
    this.configDb_ = redis.createClient(config.redis_config)

    this.mainDb_.on('error', err => { log.error(`Redis main db error: ${err}`) })
    this.configDb_.on('error', err => { log.error(`Redis config db error: ${err}`) })
  }

  /**
   * Get access point UUID by device address
   * @param  {string}  devUuid            - device GUID
   * @param  {string}  subdevAddr         - subdevice address on device
   * @return {Promise<[string, object]>}  promise with device UUID and access point data
   */
  async getAccessPointByDevice(devUuid, subdevAddr) {
    return new Promise((resolve, reject) => {
      this.configDb_.hget(`device_subdev:${devUuid}:${subdevAddr}`, 'access_point', (err, res) => {
        if (err) { reject(new Error(`Error getting access point for subdevice ${subdevAddr} of device ${devUuid}: ${err}`)); return }
        resolve(res)
      })
    })
  }

  getCtlBackup() {
    const multi = this.configDb_.multi()
    const backup = { controllers: [] }

    multi.hgetall(`osdp_lines_backup:${this.serial_}:line_1`, (err, res) => {
      if (err) { this.log_.error(`Error getting OSDP line 1 backup config: ${err}`); return }
      if (res) {
        backup[`${res.controller}:${res.line}`] = '1'
        backup.controllers.push(res.controller)
      }
    })

    multi.hgetall(`osdp_lines_backup:${this.serial_}:line_2`, (err, res) => {
      if (err) { this.log_.error(`Error getting OSDP line 2 backup config: ${err}`); return }
      if (res) {
        backup[`${res.controller}:${res.line}`] = '2'
        if (backup.controllers.every(item => item !== res.contller)) {
          backup.controllers.push(res.controller)
        }
      }
    })

    return new Promise((resolve, reject) => {
      multi.exec(err => {
        if (err) { reject(new Error(`Error getting OSDP lines backup config: ${err}`)); return }
        resolve(backup)
      })
    })
  }

  /**
   * Find device by it's address
   * @param  {string} controller - device controller serial
   * @param  {string} devAddr    - device address on controller
   * @return {Promise<object>}            device data
   */
  async findDeviceByAddr(controller, devAddr) {
    let realController = controller
    let realDevAddr = devAddr

    // Check if we backuping another controller
    let [, line, addr] = devAddr.split('/')
    await new Promise((resolve, reject) => {
      this.configDb_.hgetall(`osdp_lines_backup:${controller}:line_${line}`, (err, res) => {
        if (err) { reject(new Error(`Error getting osdp lines backup config: ${err}`)); return }
        if (res) {
          realController = res.controller
          realDevAddr = `/${res.line}/${addr}`
        }
        resolve()
      })
    })

    return new Promise((resolve, reject) => {
      this.configDb_.get(`device_search:${realController}:${realDevAddr}`, (err, res) => {
        if (err) { reject(new Error(`Error getting device ${realController}:${realDevAddr}: ${err}`)); return }

        if (res) {
          resolve(res)
        } else {
          this.log_.warn(`Device ${realController}:${realDevAddr} was not found in db!`)
          resolve(null)
        }
      })
    })
  }

  async readByDevice(devUuid, subdevAddr) {
    const uuid = await this.getAccessPointByDevice(devUuid, subdevAddr)
    if (!uuid) {
      this.log_.debug(`Subdevice ${devUuid}:${subdevAddr} is not attached to any access point`)
      return null
    }

    return this.readById(uuid)
  }

  async readById(uuid) {
    if (!validator.isUUID(uuid)) { throw new Error(`Invalid access point UUID: ${uuid}`) }

    const point = await new Promise((resolve, reject) => {
      this.mainDb_.hgetall(`access_point:${uuid}`, (err, res) => {
        if (err) { reject(new Error(`Error reading access point ${uuid} data: ${err}`)); return }
        if(res && FROM_BOOLEAN_TO_ENUM_MAP[res.low_privilege_access_confirmation] ) {
          res.low_privilege_access_confirmation = FROM_BOOLEAN_TO_ENUM_MAP[res.low_privilege_access_confirmation]
        }
        resolve(res)
      })
    })

    if (!point) {
      this.log_.warn(`Access point ${uuid} does not exist`)
      return null
    }

    let subdevices = []
    switch(point.type) {
      case 'single': subdevices = ['reader', 'lock', 'button', 'remote_button', 'open_sensor']; break
      case 'lift':
        subdevices = ['reader', 'floors'];
        try {
          point.floors = JSON.parse(point.floors)
        } catch (err) {
          this.log_.error(`Error reading floors ${err}`)
          return null
        }
        break
      case 'double': subdevices = ['side_a_reader', 'side_b_reader', 'remote_button', 'lock', 'open_sensor']; break
      case 'turnstile': subdevices = ['side_a_reader', 'side_b_reader', 'side_a_lock', 'side_b_lock',
                                      'side_a_open_sensor', 'side_b_open_sensor', 'side_a_remote_button',
                                      'side_b_remote_button', 'inside_remote_button']; break
      case 'turnstile_with_card_box': subdevices = ['side_a_reader', 'side_b_reader', 'side_a_lock', 'side_b_lock',
                                       'side_a_open_sensor', 'side_b_open_sensor', 'side_b_card_box_reader',
                                       'side_b_card_box_lock', 'side_b_card_box_sensor', 'side_a_remote_button',
                                       'side_b_remote_button', 'inside_remote_button']; break
      case 'mantrap': subdevices = ['side_a_reader', 'side_b_reader', 'side_inner_reader', 'access_confirmed_relay',
                                    'side_inner_open_sensor', 'side_a_lock', 'side_b_lock', 'busy_indication_relay',
                                    'side_a_open_sensor', 'side_b_open_sensor', 'side_b_card_box_reader',
                                    'side_b_card_box_lock', 'side_b_card_box_sensor', 'side_a_remote_button',
                                    'side_b_remote_button', 'inside_remote_button']; break
      case 'barrier': subdevices = ['side_a_reader', 'side_b_reader', 'up_lock', 'down_lock', 'side_a_sensor',
                                    'side_b_sensor', 'open_sensor', 'remote_button', 'inside_remote_button', 'deny_remote_button']
        break
      default: this.log_.warn(`Unexpected access point type: ${point.type}!`)
    }

    const backup = await this.getCtlBackup()
    await this.readSubdevicesData(point, subdevices, backup)
    if (point.controller !== this.serial_ && backup.controllers.some(item => item === point.controller)) {
      point.controller = this.serial_
    }

    // Set extended parameters
    for (const param of EXT_PARAMS) {
      if (!(param.name in point)) { point[param.name] = param.default; continue }
      switch (param.type) {
        case 'integer': point[param.name] = Number.parseInt(point[param.name], 10); break
        case 'boolean': point[param.name] = point[param.name] === '1'; break
      }
    }

    return point
  }

  readSubdevicesData(point, subdevices, backup) {
    const multi = this.configDb_.multi()
    // Если лифт - раскрываем этажи
    if (subdevices.includes('floors')) {
      subdevices = subdevices.filter(i => i !== 'floors')
      Object.keys(point.floors).forEach((key) => {
        if (point.floors[key].button) {
          const path = `${key}:floor:${point.floors[key].floor}:${point.floors[key].privilege}:${point.floors[key].control}:button`
          point[path] = point.floors[key].button
          subdevices.push(path)
        }
        if (point.floors[key].busy_indication_relay) {
          const path = `${key}:floor:${point.floors[key].floor}:${point.floors[key].privilege}:${point.floors[key].control}:busy_indication_relay`
          point[path] = point.floors[key].busy_indication_relay
          subdevices.push(path)
        }
      })
    }
    subdevices.forEach(id => {
      const subdevice = point[id]
      if (!subdevice) { return }

      const [devUuid, subdevAddr] = subdevice.split(':', 2)
      point[id] = { device_uuid: devUuid, subdev_addr: subdevAddr }
      multi.hget(`device_subdev:${subdevice}`, 'type', (err, res) => {
        if (err) { this.log_.error(`Error getting device ${devUuid} subdevice ${subdevAddr} data: ${err}`); return }
        point[id].type = res
      })
      multi.hmget(`device:${devUuid}`, 'address', 'controller', (err, res) => {
        if (err) { this.log_.error(`Error getting device ${devUuid} address: ${err}`); return }

        let [address, controller] = res

        if (!address || !controller) { return }

        // Check if we backuping another controller
        if (controller !== this.serial_) {
          const [, line, addr] = address.split('/')
          const backupLine = backup[`${controller}:${line}`]
          if (backupLine) { address = `/${backupLine}/${addr}` }
        }

        point[id].device_addr = address
        point.controller = controller
      })
    })

    return new Promise((resolve, reject) => {
      multi.exec((err, results) => {
        if (err) { return reject(new Error(`Error getting subdevices data: ${err}`)) }
        // Перезаписываем этажи лифта
        if (point.floors) {
          point.floors = {}
          Object.keys(point).forEach((key) => {
            if (key.indexOf('floor:') !== -1) {
              const [uuid,,floor, privilege, control, device_type] = key.split(":")
              if (!point.floors[floor]) {
                point.floors[floor] = {
                  uuid,
                  privilege: parseInt(privilege),
                  control: Boolean(control === 'true'),
                }
              }
              point.floors[floor][device_type] = {
                device_type,
                ...Object.assign({}, point[key])
              }
              delete point[key]
            }
          })
        }
        for (let i = 0; i < results.length; ++i) {
          if (results[i] instanceof redis.RedisError) {
            return reject(new Error(`Error getting subdevice data: ${results[i]}`))
          }
        }

        resolve()
      })
    })
  }

  readCardPrivilege(code) {
    return new Promise((resolve, reject) => {
      this.mainDb_.hget(`card:${code}`, 'privilege', (err, res) => {
        if (err) { reject(new Error(`Error reading card privilege: ${err}`)) }
        else {
          const privilege = Number.parseInt(res, 10)
          resolve(Number.isNaN(privilege) ? 0 : privilege)
        }
      })
    })
  }

  readCardExtPrivileges(code) {
    return new Promise((resolve, reject) => {
      this.mainDb_.hget(`card:${code}`, 'ext_privileges', (err, res) => {
        if (err) { reject(new Error(`Error reading card privilege: ${err}`)) }
        else {
          resolve(res ? res.split(",") : [])
        }
      })
    })
  }

  closeDbConnections() {
    this.mainDb_.quit()
    this.configDb_.quit()
  }
}

module.exports = function(RED) {
  function readAccessPoint(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const config = node.context().global.skdConfig
    const log = node.context().global.getLogger('EXECUTOR.ACCESS_POINT')
    const apReader = new AccessPointReader(config, log)

    node.on('input', async msg => {
      const event = msg.payload
      try {
        const uuid = event.access_point_uuid
        const name = event.access_request ? event.access_request.access_point_name : ''
        if (uuid) { log.debug(`Reading access point ${uuid} ${name} data`) }
        else { log.debug(`Reading access point by device: ${event.device_addr}/${event.subdev_addr}`) }

        let point = null
        if (event.access_point_uuid) {
          point = await apReader.readById(event.access_point_uuid)
        } else {
          const devUuid = await apReader.findDeviceByAddr(config.serial, event.device_addr)
          if (devUuid) {
            event.device_uuid = devUuid
            point = await apReader.readByDevice(devUuid, event.subdev_addr)
          }
        }

        if (point) {
          if (typeof point.close_timeout !== 'number' || Number.isNaN(point.close_timeout)) { point.close_timeout = 5 }
          if (typeof point.remote_close_timeout !== 'number' || Number.isNaN(point.remote_close_timeout)) { point.remote_close_timeout = 5 }
          if (typeof point.door_hold_timeout !== 'number' || Number.isNaN(point.door_hold_timeout)) { point.door_hold_timeout = 5 }
          if (point.door_hold_timeout < Math.max(point.close_timeout, point.remote_close_timeout)) {
            point.door_hold_timeout = Math.max(point.close_timeout, point.remote_close_timeout)
          }
          point.privilege = Number.parseInt(point.privilege, 10)

          event.access_point = point

          log.debug(`Successfully read access point ${point.uuid} "${point.name}"`)
          if (event.type === 'CARD READ') {
            try {
              event.card_privilege = await apReader.readCardPrivilege(event.data)
              event.card_ext_privilege = await apReader.readCardExtPrivileges(event.data)
              if (event.card_ext_privilege.includes('EASY_ACCESS')) {
                event.skip_pin_code = event.card_privilege >= point.privilege
              }
            } catch(err) {
              log.error(`Error calculating pin code skipping: ${err.message}`)
            }
          }
          node.send(msg)
        }
      } catch (err) {
        const message = `Error reading access point ${event.access_point_uuid}: ${err.message}`
        log.error(message)
        node.error(message)
      }
    })

    node.on('close', () => {
      apReader.closeDbConnections()
    })
  }

  RED.nodes.registerType('skd-access-point', readAccessPoint)
}
