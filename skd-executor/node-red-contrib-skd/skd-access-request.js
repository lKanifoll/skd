/**
 * @module node-red-contrib-skd/skd-access-request
 * SKD access request creator module
 */
const redis = require('redis')

/**
 * @typedef AccessRequest
 * @alias AccessRequest
 * @type {object}
 * @property {number} req_id                 - request UUID
 * @property {number} timestamp              - request timestamp
 * @property {string} reason                 - access event reason
 * @property {string} type                   - access event type
 * @property {string} user_uuid              - request cause user UUID
 * @property {string} user_name              - request cause user full name
 * @property {string} user_terra             - request cause user current location
 * @property {string} card_code              - request cause card code
 * @property {number} card_privilege         - request cause card privilege
 * @property {string} device_uuid            - device that activated request generation UUID
 * @property {string} from                   - territory from which access requested
 * @property {string} to                     - territory to which access requested
 * @property {string} access_point_uuid      - access point through which access requested UUID
 * @property {string} access_point_name      - access point through which access requested name
 * @property {number} access_point_privilege - access point through which access requested privilege
 * @property {string} [pin]                  - ACCEPTED, REJECTED or DURESS
 */

/**
 * @class AccessRequestCreator implements access request generator
 * @alias AccessRequestCreator
 */
class AccessRequestCreator {

  /**
   * Create new access request creator instance
   * @param {ExecutorConfig}  config - executor configuration
   * @param {object} log    - logger
   */
  constructor(config, log) {
    this.config_ = config
    this.log_ = log
    this.mainDb_ = redis.createClient(config.redis_main)
    this.configDb_ = redis.createClient(config.redis_config)

    this.mainDb_.on('error', err => {
      this.log_.error(`Main db error: ${err}`)
    })
    this.configDb_.on('error', err => {
      this.log_.error(`Config db error: ${err}`)
    })
  }

  // Создаем CONFIRM CARD реквест только, если не выбраны другие настройки подтверждения
  isMultiConfirm(point){
    let count = 0
    if (point.low_privilege_access_confirmation && point.low_privilege_access_confirmation !== 'NEVER') {
      count++
    }
    if (point.external_access_confirmation && point.external_access_confirmation !== 'NEVER') {
      count++
    }
    if (point.access_with_card_confirmation && point.access_with_card_confirmation !== 'NEVER') {
      count++
    }

    return count > 1
  }

  isCardConfirm(accessPoint, cardPrivilege, type){
    return accessPoint.access_with_card_confirmation !== 'NEVER' &&
    (accessPoint.access_with_card_confirmation === 'ALWAYS'
    || accessPoint.access_with_card_confirmation === 'ENOUGH_PRIVILEGE' && cardPrivilege >= accessPoint.privilege
    || cardPrivilege < accessPoint.privilege && accessPoint.access_with_card_confirmation === 'NOT_ENOUGH_PRIVILEGE') 
    && type === 'CARD READ'
  }

  isDenyButton(event) {
    const denyButton = event.access_point.deny_remote_button
    return denyButton && (event.device_addr === denyButton.device_addr && event.subdev_addr === denyButton.subdev_addr)
  }

  isConfirmButton(event) {
    const confirmButton = event.access_point.inside_remote_button
    return confirmButton && (event.device_addr === confirmButton.device_addr && event.subdev_addr === confirmButton.subdev_addr)
  }

  getAccessDirection(event) {
    const point = event.access_point
    let from = '', to = '', fromSide = ''

    if (event.type === 'API REQUEST' || event.type === 'DEVICE MANAGEMENT') {
      fromSide = event.from_side
      if (event.from_side === 'a') {
        switch (point.type) {
          case 'single':
            from = to = point.terra
            break
          default:
            from = point.side_a_terra
            to = point.side_b_terra
            break
        }
      } else {
        switch (point.type) {
          case 'single':
            from = to = point.terra
            break
          default:
            from = point.side_b_terra
            to = point.side_a_terra
            break
        }
      }

      return [from, to, fromSide]
    }

    const active = `${event.device_uuid}:${event.subdev_addr}`
    let reader, button, remote_button
    switch (point.type) {
      case 'single':
        reader = point.reader ? `${point.reader.device_uuid}:${point.reader.subdev_addr}` : ''
        button = point.button ? `${point.button.device_uuid}:${point.button.subdev_addr}` : ''
        remote_button = point.remote_button ? `${point.remote_button.device_uuid}:${point.remote_button.subdev_addr}` : ''
        from = point.terra
        to = point.terra
        fromSide = active === reader ? 'a' : 'b'
        if (active !== reader && active !== button && active !== remote_button) {
          throw new Error(`Reader and terra mismatch for access point`)
        }
        break
      case 'lift':
        reader = point.reader ? `${point.reader.device_uuid}:${point.reader.subdev_addr}` : ''
        button = point.button ? `${point.button.device_uuid}:${point.button.subdev_addr}` : ''
        remote_button = point.remote_button ? `${point.remote_button.device_uuid}:${point.remote_button.subdev_addr}` : ''
        from = point.terra
        to = point.terra
        fromSide = active === reader ? 'a' : 'b'
        if (active !== reader && active !== button && active !== remote_button) {
          throw new Error(`Reader and terra mismatch for access point`)
        }
        break
      case 'double':
      case 'barrier':
        if (`${point.side_a_reader.device_uuid}:${point.side_a_reader.subdev_addr}` === active || point.side_a_lpr === event.device_uuid) {
          from = point.side_a_terra
          to = point.side_b_terra
          fromSide = 'a'
        } else if (`${point.side_b_reader.device_uuid}:${point.side_b_reader.subdev_addr}` === active || point.side_b_lpr === event.device_uuid) {
          from = point.side_b_terra
          to = point.side_a_terra
          fromSide = 'b'
        } else if (point.remote_button && `${point.remote_button.device_uuid}:${point.remote_button.subdev_addr}` === active) {
          from = ''
          to = ''
        } else if(point.inside_remote_button && `${point.inside_remote_button.device_uuid}:${point.inside_remote_button.subdev_addr}` === active) {
          if(`${point.side_a_reader.device_uuid}:${point.side_a_reader.subdev_addr}` === active) {
            from = point.side_a_terra
            to = point.side_b_terra
            fromSide = 'a'
          }
          else if(`${point.side_b_reader.device_uuid}:${point.side_b_reader.subdev_addr}` === active) {
            from = point.side_b_terra
            to = point.side_a_terra
            fromSide = 'b'
          }
        }
        else if(point.deny_remote_button && `${point.deny_remote_button.device_uuid}:${point.deny_remote_button.subdev_addr}` === active) {
          if(`${point.side_a_reader.device_uuid}:${point.side_a_reader.subdev_addr}` === active) {
            from = point.side_a_terra
            to = point.side_b_terra
            fromSide = 'a'
          }
          else if(`${point.side_b_reader.device_uuid}:${point.side_b_reader.subdev_addr}` === active) {
            from = point.side_b_terra
            to = point.side_a_terra
            fromSide = 'b'
          }
        }
        else {
          throw new Error(`Reader and terra mismatch for access point`)
        }
        break
      case 'turnstile':
        if (`${point.side_a_reader.device_uuid}:${point.side_a_reader.subdev_addr}` === active ||
          `${point.side_a_remote_button.device_uuid}:${point.side_a_remote_button.subdev_addr}` === active) {
          from = point.side_a_terra
          to = point.side_b_terra
          fromSide = 'a'
        } else if (`${point.side_b_reader.device_uuid}:${point.side_b_reader.subdev_addr}` === active ||
          `${point.side_b_remote_button.device_uuid}:${point.side_b_remote_button.subdev_addr}` === active) {
          from = point.side_b_terra
          to = point.side_a_terra
          fromSide = 'b'
        }
        else if(point.inside_remote_button && `${point.inside_remote_button.device_uuid}:${point.inside_remote_button.subdev_addr}` === active) {
          if(`${point.side_a_reader.device_uuid}:${point.side_a_reader.subdev_addr}` === active) {
            from = point.side_a_terra
            to = point.side_b_terra
            fromSide = 'a'
          }
          else if(`${point.side_b_reader.device_uuid}:${point.side_b_reader.subdev_addr}` === active) {
            from = point.side_b_terra
            to = point.side_a_terra
            fromSide = 'b'
          }
        }
        else {
          throw new Error(`Reader and terra mismatch for access point}`)
        }
        break
      case 'turnstile_with_card_box':
        if (`${point.side_a_reader.device_uuid}:${point.side_a_reader.subdev_addr}` === active ||
          `${point.side_a_remote_button.device_uuid}:${point.side_a_remote_button.subdev_addr}` === active) {
          from = point.side_a_terra
          to = point.side_b_terra
          fromSide = 'a'
        } else if (`${point.side_b_reader.device_uuid}:${point.side_b_reader.subdev_addr}` === active ||
          `${point.side_b_card_box_reader.device_uuid}:${point.side_b_card_box_reader.subdev_addr}` === active ||
          `${point.side_b_remote_button.device_uuid}:${point.side_b_remote_button.subdev_addr}` === active) {
          from = point.side_b_terra
          to = point.side_a_terra
          fromSide = 'b'

          // Add card box access mark to skip disposable forbidden on card box
          event.from_card_box = `${point.side_b_card_box_reader.device_uuid}:${point.side_b_card_box_reader.subdev_addr}` === active
        }
        else if(point.inside_remote_button && `${point.inside_remote_button.device_uuid}:${point.inside_remote_button.subdev_addr}` === active) {
          if(`${point.side_a_reader.device_uuid}:${point.side_a_reader.subdev_addr}` === active) {
            from = point.side_a_terra
            to = point.side_b_terra
            fromSide = 'a'
          }
          else if(`${point.side_b_reader.device_uuid}:${point.side_b_reader.subdev_addr}` === active) {
            from = point.side_b_terra
            to = point.side_a_terra
            fromSide = 'b'
          }
        }
        else {
          throw new Error(`Reader and terra mismatch for access point}`)
        }
        break
      // TODO: Здесь устанавливается некорректное направление прохода с подтверждением по нажатию кнопки
      case 'mantrap':
        // TODO: Решить проблему с направлением прохода, чтобы не приходилось модифицировать исходники, - только flow
        if (point.inside_remote_button && `${point.inside_remote_button.device_uuid}:${point.inside_remote_button.subdev_addr}` === active) {
          if(event.from_side === 'a') {
            from = point.side_a_terra
            to = point.side_b_terra
            fromSide = 'a'
          }
          if(event.from_side === 'b') {
            from = point.side_b_terra
            to = point.side_a_terra
            fromSide = 'b'
          }
        } else if (
          `${point.side_a_reader.device_uuid}:${point.side_a_reader.subdev_addr}` === active ||
          `${point.side_a_remote_button.device_uuid}:${point.side_a_remote_button.subdev_addr}` === active ||
          `${point.side_inner_reader.device_uuid}:${point.side_inner_reader.subdev_addr}` === active
        ) {
          from = point.side_a_terra
          to = point.side_b_terra
          fromSide = 'a'
        } else if (`${point.side_b_reader.device_uuid}:${point.side_b_reader.subdev_addr}` === active ||
          `${point.side_b_card_box_reader.device_uuid}:${point.side_b_card_box_reader.subdev_addr}` === active ||
          `${point.side_b_remote_button.device_uuid}:${point.side_b_remote_button.subdev_addr}` === active) {
          from = point.side_b_terra
          to = point.side_a_terra
          fromSide = 'b'

          // Add card box access mark to skip disposable forbidden on card box
          event.from_card_box = `${point.side_b_card_box_reader.device_uuid}:${point.side_b_card_box_reader.subdev_addr}` === active
        } else {
          throw new Error(`Reader and terra mismatch for access point`)
        }
        break
      default:
        throw new Error(`Unsupported access point ${point.uuid} type ${point.type}!`)
    }

    return [from, to, fromSide]
  }

  /**
   * Create new access request
   * @param  {object}  event     - card read event
   * @param  {number}  requestId - request id as UUID
   * @return {Promise<AccessRequest|null>}           new access request or null if it can't be generated
   */
  async createAccessRequest(event, requestId) {
    const point = event.access_point
    if (!point) {
      this.log_.warn(`Reader ${this.config_.serial}:${event.device_addr}:${event.subdev_addr} with no access point activated!`)
      return null
    }

    const noButtonConfirm = !event.access_point.low_privilege_access_confirmation || event.access_point.low_privilege_access_confirmation === 'NEVER'

    if(noButtonConfirm && (this.isDenyButton(event) || this.isConfirmButton(event))){
      this.log_.warn('Confirmation/deny attempts without confirmation ext parameter')
      return null
    }

    const buttonEvent = event.type === 'BUTTON PRESSED' || event.type === 'REMOTE BUTTON PRESSED' || event.type === 'DEVICE MANAGEMENT' || event.type === 'CONFIRM BUTTON PRESSED'
    let user = { uuid: '', name: '', terra: '' }
    let pinAccepted = false
    let card = ''
    let apPinAccepted = false
    let duressPin = false
    let badApPin = false
    let ambiguousPin = false

    if (!buttonEvent) {
      // Access point pin code automatically
      if (point && point.pin_code && event.access_point_pin) {
        duressPin = this.calculateDuressPin(event.access_point_pin) == point.pin_code
        if (duressPin || point.pin_code === event.access_point_pin) {
          this.log_.info(`Access point opened by it's pin code`)
          apPinAccepted = true
        }
      }

      if (!apPinAccepted) {
        if (event.identification_method === 'card_and_pin') {
          this.log_.debug(`Handling card ${event.card_code} and pin code ${event.pin}`)
          card = event.card_code
          user = await this.getCardUser(card)
          const users = await this.getPinUsers(event.pin)
          pinAccepted = users.some(item => item.uuid === user.uuid)
          if (!pinAccepted) {
            const duressUsers = await this.getUsersUnderDuress(event.pin)
            duressPin = duressUsers.some(item => item.uuid === user.uuid)
          }
        } else {
          card = event.type === 'CARD READ' ? event.data : null
          if (card) {
            this.log_.debug(`Handling CARD READ event for card ${card} on ${event.device_addr}:${event.subdev_addr}`)
            user = await this.getCardUser(card)
          } else if (event.type === 'API REQUEST' || event.type === 'CAR NUMBER READ') {
            this.log_.debug(`Handling ${event.type} event for ${event.user_uuid}`)
            user = { uuid: event.user_uuid, ...(await this.readUserData(event.user_uuid)) }
          } else {
            const users = await this.getPinUsers(event.pin)
            ambiguousPin = users.length > 1
            this.log_.debug(`Handling PIN CODE event on ${event.device_addr}:${event.subdev_addr}`)
            user = users[0] || { uuid: '', name: '', terra: '' }
            pinAccepted = !!user.uuid
            if (!user.uuid) {
              user = (await this.getUsersUnderDuress(event.pin))[0] || { uuid: '', name: '', terra: '' }
              duressPin = !!user.uuid
            }
          }
        }
      }

      if (!user.uuid && !apPinAccepted) {
        badApPin = ('access_point_pin' in event)
        this.log_.warn(`Access request for ${card ? `card ${card}` : (event.identification_method === 'lpr' ? 'lpr' : 'pin')} with no user`)
      }

      this.log_.debug(`Got access creds: ${point.uuid} (${point.name}), ${user.uuid} (${user.name})`)
    }

    const [from, to, fromSide] = this.getAccessDirection(event)
    const accessRequest = {
      req_id: requestId,
      timestamp: Date.now(),
      tz_offset: Number.parseInt(process.env.TZ_OFFSET, 10),
      reason: buttonEvent ? event.type : this.isCardConfirm(point, user.privilege, event.type) && !this.isMultiConfirm(point) ? 'CARD CONFIRM' : 'ACCESS REQUEST',
      type: 'REQUEST',
      user_uuid: user.uuid,
      user_type: user.type,
      user_name: user.name,
      user_terra: user.terra,
      identifier_format: user.format,
      card_code: '',
      card_privilege: 0,
      device_uuid: event.device_uuid,
      from: from,
      to: to,
      from_side: fromSide,
      from_card_box: event.from_card_box,
      access_point_uuid: point.uuid,
      access_point_name: `ТП "${point.name}"`,
      access_point_privilege: point.privilege,
      identification_method: event.identification_method,
      car_number: event.car_number
    }

    if (event.type === 'CARD READ' && event.identification_method === 'lpr_and_card' && event.lpr_user_uuid !== user.uuid) {
      accessRequest.user_notify = 'USER MISMATCH'
    }

    if (apPinAccepted) {
      accessRequest.pin = duressPin ? 'DURESS' : 'ACCEPTED'
      return accessRequest
    } else if (badApPin) {
      accessRequest.pin = 'REJECTED'
      return accessRequest
    }
    if (buttonEvent) {
      if(event.type === 'DEVICE MANAGEMENT') {
          accessRequest.user_notify = 'REMOTE BUTTON PRESSED'
      }
      return accessRequest
    }

    switch (event.identification_method) {
      case 'card_and_pin':
        accessRequest.card_code = event.card_code
        accessRequest.card_privilege = user.privilege
        accessRequest.request_timeout = event.access_point.request_timeout || false
        if (event.type === 'KEY PRESSED') {
          accessRequest.pin = duressPin ? 'DURESS' : pinAccepted ? 'ACCEPTED' : 'REJECTED'
        }
        break
      case 'card':
      case 'bio':
      case 'lpr_or_card':
      case 'lpr_and_card':
        accessRequest.card_code = event.data
        accessRequest.card_privilege = user.privilege
        break
      case 'card_or_pin':
        if (event.type === 'CARD READ') {
          accessRequest.card_code = event.data
          accessRequest.card_privilege = user.privilege
        } else {
          accessRequest.pin = duressPin ? 'DURESS' : ambiguousPin ? 'AMBIGUOUS' : pinAccepted ? 'ACCEPTED' : 'REJECTED'
        }
        break
      case 'lpr':
        return accessRequest
      case 'multi_factor': {
        if (event.type === 'CARD READ') {
          accessRequest.card_code = event.data
        }
        accessRequest.auth_factors = event.access_point.auth_factors
        accessRequest.card_privilege = event.card_privilege || 0
        accessRequest.auth_factors_finaly = event.access_point.auth_factors_finaly || false
        if (event.type === 'KEY PRESSED') {
          accessRequest.pin = duressPin ? 'DURESS' : ambiguousPin ? 'AMBIGUOUS' : pinAccepted ? 'ACCEPTED' : 'REJECTED'
        }
        return accessRequest
      }
      default:
        if (event.type !== 'API REQUEST') {
          throw new Error(`Error creating access request from event ${JSON.stringify(event)}: Unsupported identification method ${event.identification_method}`)
        }
    }

    if (event.type === 'API REQUEST') {
      if(event.card_code) {
        user = await this.getCardUser(event.card_code)
      }
      accessRequest.card_privilege = user.privilege || event.privilege
      accessRequest.api_request_from = event.from_ip
      accessRequest.card_code = event.card_code || ""
      accessRequest.reason = 'API REQUEST'
    }

    return accessRequest
  }

  /**
   * Find device by it's address
   * @param  {string} controller    - device controller serial
   * @param  {string} devAddr       - device address on controller
   * @return {Promise<string|null>} device uuid
   */
  findDeviceByAddr(controller, devAddr) {
    return new Promise((resolve, reject) => {
      this.configDb_.get(`device_search:${this.config_.serial}:${devAddr}`, (err, res) => {
        if (err) {
          reject(new Error(`Error getting device ${controller}:${devAddr}: ${err}`))
          return
        }

        if (res) {
          resolve(res)
        } else {
          this.log_.warn(`Device ${controller}:${devAddr} was not found in db!`)
          resolve(null)
        }
      })
    })
  }

  /**
   * Get access point data by device and subdevice addresses
   * @param  {string}  devUuid    - device UUID
   * @param  {string}  subdevAddr - subdevice address
   * @return {Promise<object>}            access point data
   */
  async getAccessPoint(devUuid, subdevAddr) {
    const uuid = await new Promise((resolve, reject) => {
      this.configDb_.hget(`device_subdev:${devUuid}:${subdevAddr}`, 'access_point', (err, res) => {
        if (err) {
          reject(new Error(`Error getting access point for subdevice ${subdevAddr} of device ${devUuid}: ${err}`))
          return
        }
        resolve(res)
      })
    })

    if (!uuid) {
      return null
    }

    return await new Promise((resolve, reject) => {
      this.mainDb_.hgetall(`access_point:${uuid}`, (err, res) => {
        if (err) {
          reject(new Error(`Error getting access point ${uuid} name: ${err}`))
          return
        }
        if (res === null) {
          reject(new Error(`Access point ${uuid} does not exist`))
          return
        }
        resolve(res)
      })
    })
  }

  /**
   * Get device UUID and corresponding access point data
   * @param  {string}  controller - device controller serial
   * @param  {string}  devAddr    - device address on controller
   * @param  {string}  subdevAddr - subdevice address on device
   * @return {Promise<[string, object]>}            promise with device UUID and access point data
   */
  async getDeviceAndAccessPoint(controller, devAddr, subdevAddr) {
    const uuid = await this.findDeviceByAddr(controller, devAddr)
    if (uuid === null) {
      return [null, null]
    }

    const ap = await this.getAccessPoint(uuid, subdevAddr)
    return [uuid, ap]
  }

 /**
   * Get card owner
   * @param  {string}  code - card code
   * @return {Promise<object>}      user data
   */
 async getCardUser(code) {
  // Get card data
  let ret = { uuid: '', name: '', privilege: 0, type: 'staff', format: ''}
  await new Promise((resolve, reject) => {
    this.mainDb_.hmget(`card:${code}`, 'user_uuid', 'privilege', 'format', 'user_type', (err, res) => {
      if (err) {
        reject(new Error(`Error getting card data from redis: ${err}`))
      } else {
        const user_uuid = res[0] || ''
        const user_type = res[3] || 'staff'
        ret.uuid = user_uuid
        ret.type = user_type
        ret.privilege = res[1] || 0
        ret.privilege = Number.parseInt(ret.privilege, 10)
        ret.format = res[2] || ''
        resolve()
      }
    })
  })

  ret = { ...ret, ...await this.readUserData(ret.uuid, ret.type) }

  return ret
}

  async getPinUsers(pin) {
    const ids = await new Promise((resolve, reject) => {
      this.mainDb_.lrange(`pin:${pin}`, 0, -1, (err, res) => {
        if (err) {
          return reject(new Error(`Error getting pin users list: ${err}`))
        }
        resolve(res)
      })
    })

    const ret = []
    for (let uuid of ids) {
      ret.push({ uuid, ...(await this.readUserData(uuid)) })
    }

    return ret
  }

  calculateDuressPin(pin) {
    const last = Number.parseInt(pin.charAt(pin.length - 1), 10)
    if (Number.isNaN(last)) {
      return []
    }
    let duressPin = pin.slice(0, pin.length - 1)
    if (last === 9) {
      duressPin += '0'
    } else {
      duressPin += (last + 1).toString()
    }

    return duressPin
  }

  async getUsersUnderDuress(pin) {
    if (!pin) {
      return []
    }

    const duressPin = this.calculateDuressPin(pin)

    const ids = await new Promise((resolve, reject) => {
      this.mainDb_.lrange(`pin:${duressPin}`, 0, -1, (err, res) => {
        if (err) {
          return reject(new Error(`Error getting pin users list: ${err}`))
        }
        resolve(res)
      })
    })

    if (!ids.length) {
      return []
    }

    const ret = []
    for (const id of ids) {
      ret.push({ uuid: id, ...(await this.readUserData(id)) })
    }

    return ret
  }


  readUserData(uuid, type = 'staff') {
    const ret = { name: '', terra: '' }

    if (!uuid) {
      return ret
    }

    // Get user full name
    this.log_.verbose(`Getting user ${uuid} full name and terra`)

    return new Promise((resolve, reject) => {
      const multi = this.mainDb_.multi()
      multi.hmget(`${type}:${uuid}`, 'surname', 'name', 'second_name', (err, res) => {
        if (err) {
          this.log_.error(`Error getting user ${uuid} full name: ${err}`)
        } else {
          ret.name = `${res[0]} ${res[1]} ${res[2]}`
        }
      })
      multi.hget(`token:${uuid}:apb`, 'terra', (err, res) => {
        if (err) {
          this.log_.error(`Error getting user terra: ${err}`)
        } else {
          ret.terra = res || ''
        }
      })

      multi.exec(err => {
        if (err) {
          reject(new Error(`Error getting user data: ${err}`))
        } else {
          resolve(ret)
        }
      })
    })
  }

  /**
   * Close database connections
   */
  closeDbConnections() {
    this.mainDb_.quit()
    this.configDb_.quit()
  }
}


module.exports = function (RED) {
  function createRequest(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const log = node.context().global.getLogger('EXECUTOR.ACCESS_REQUEST')
    const config = node.context().global.skdConfig
    const creator = new AccessRequestCreator(config, log)

    node.on('input', msg => {
      /** @type {FunctionGlobalContext} */
      const ctx = node.context().global
      creator.createAccessRequest(msg.payload, ++ctx.requestId)
        .then(request => {
          if (request === null) {
            delete msg.payload.pin
            delete msg.payload.access_point_pin
            delete msg.payload.access_point.pin_code
            log.warn(`Unable to create access request from ${JSON.stringify(msg.payload)}`)
          } else {
            msg.payload.access_request = request
            msg.payload.device_uuid = request.device_uuid
            delete request.device_uuid
            this.send(msg)
          }
        })
        .catch(err => {
          delete msg.payload.pin
          delete msg.payload.access_point_pin
          if (msg && msg.payload && msg.payload.access_point) {
            delete msg.payload.access_point.pin_code
          }

          const message = `Error creating access request from ${JSON.stringify(msg.payload)}: ${err.message}`
          log.error(message)
          node.error(message)
        })
    })

    node.on('close', () => {
      creator.closeDbConnections()
    })
  }

  RED.nodes.registerType('skd-access-request', createRequest)
}
