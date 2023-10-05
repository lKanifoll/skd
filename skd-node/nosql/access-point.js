/**
 * Access point model module
 * @module nosql/access-point
 * @see module:nosql/access-point
 * @see AccessPointModel
 * @see module:nosql/device
 */

const intel = require('intel')
const redis = require('redis')
const config = require('config')
const mqtt = require('mqtt')
const Util = require('./util')
const RequestError = require('../util/request-error')
const LuaLoader = require('../util/lua-loader')
const replicator  = require('../util/replicator')
const configurator = require('../util/configurator')
const Notifier = require('../util/notifier')
const dbManager = require('../util/redis-manager')
const EventSender = require('../util/event-sender')
const SubdeviceModel = require('./subdevice')
const log = intel.getLogger('REST.MODEL.ACCESS_POINT')
const db = dbManager.createConnection(config.redis_main, log)
const schemas = require('./schemas/index')

replicator.on('accessPointsListChanged', () => {
  configurator.sendRequest({type: 'RELOAD HAL ACCESS POINTS LIST'})
})

const EXT_PARAMS_SECTIONS = ['Время ожидания', 'Считыватели', 'Датчики', 'Доступ']

const FROM_BOOLEAN_TO_ENUM_MAP = { '0': 'NEVER' , '1': 'NOT_ENOUGH_PRIVILEGE'}

// Set extended parameters defaults and description
const EXT_PARAMS = [

  // Время ожидания
  { sectionID: 0, name: 'close_timeout', type: 'integer', default_value: 5, description: 'Время закрытия замка двери после локального открытия, сек.' },
  { sectionID: 0, name: 'remote_close_timeout', type: 'integer', default_value: 5, description: 'Время закрытия замка двери после удалённого открытия, сек.' },
  { sectionID: 0, name: 'door_hold_timeout', type: 'integer', default_value: 5, description: 'Максимальное время удержания двери, сек.' },
  { sectionID: 0, name: 'apb_cancel_timeout', type: 'integer', default_value: 30, description: 'Время действия ограничений зонального контроля, мин.' },
  { sectionID: 0, name: 'lock_impulse_time_ms', type: 'integer', default_value: 1000, description: 'Длительность импульса на реле шлагбаума, мс.' },
  { sectionID: 0, name: 'bruteforce_block_timeout_min', type: 'integer', default_value: 2, description: 'Время блокировки двери после превышения лимита неудачных попыток доступа, мин.' },
  { sectionID: 0, name: 'on_guard_set_by_code_timeout_sec', type: 'integer', default_value: 0, description: 'Задержка при постановке на охрану через код на считывателе, сек.' },
  { sectionID: 0, name: 'access_multiplicity_timeout_sec', type:'integer', default_value: 3, description: 'Максимальное время ожидания множественного прохода, сек.' },
  { sectionID: 0, name: 'external_access_confirmation_timeout_sec', type: 'integer', default_value: 3, description: 'Максимальное время ожидания подтверждения прохода внешней системой, сек.' },
  { sectionID: 0, name: 'low_privilege_access_confirmation_wait_time', type: 'integer', default_value: 20, description: 'Максимальное время ожидания подтверждения прохода кнопкой подтверждения, сек' },
  { sectionID: 0, name: 'turnstile_block_timeout_ms', type: 'integer', default_value: 0, description: 'Время ожидания перед блокировкой турникета, мс.' },
  { sectionID: 0, name: 'access_with_card_confirmation_timeout', type: 'integer', default_value: 3, description: 'Максимальное время ожидания прохода с подтверждением картой, сек.' },

  // Считыватели
  { sectionID: 1, name: 'reader_activation_sound', type: 'boolean', default_value: true, description: 'Звуковая индикация срабатывания считывателя' },
  { sectionID: 1, name: 'reader_activation_light', type: 'boolean', default_value: true, description: 'Световая индикация срабатывания считывателя' },
  { sectionID: 1, name: 'pin_code', type: 'string', default_value: '', description: 'Пин код точки прохода' },

  // Датчики
  { sectionID: 2, name: 'open_sensor_nc', type: 'boolean', default_value: true, description: 'Датчика прохода/проезда/положения двери нормально замкнутый' },
  { sectionID: 2, name: 'barrier_up_lock_impulse', type: 'boolean', default_value: false, description: 'Импульсное реле подъёма шлагбаума' },
  { sectionID: 2, name: 'barrier_has_auto_close', type: 'boolean', default_value: false, description: 'Шлагбаум закрывается самостоятельно' },

  // Доступ
  { sectionID: 3, name: 'max_forbidden_attempts', type: 'integer', default_value: 0, description: 'Количество неудачных попыток входа подряд до блокировки (0 - не ограничено)' },
  { sectionID: 3, name: 'disposable_forbidden_on_side_a', type: 'boolean', default_value: false, description: 'Проход по разовым картам со стороны A запрещён' },
  { sectionID: 3, name: 'disposable_forbidden_on_side_b', type: 'boolean', default_value: false, description: 'Проход по разовым картам со стороны B запрещён' },
  { sectionID: 3, name: 'offline_exit', type: 'boolean', default_value: true, description: 'Разрешить аварийный выход при потере связи' },
  { sectionID: 3, name: 'offline_exit_from_side_a', type: 'boolean', default_value: false, description: 'Аварийный выход со стороны A' },
  { sectionID: 3, name: 'duress_access_forbidden', type: 'boolean', default_value: false, description: 'Проход под принуждением запрещён' },
  { sectionID: 3, name: 'access_multiplicity', type: 'integer', default_value: 1, description: 'Кол-во человек необходимое для прохода' },
  { sectionID: 3, name: 'external_access_confirmation', type: 'enum', default_value: 'NEVER', default_label: 'Нет', values: [{value: 'NEVER' , label: 'Нет'}, {value: 'ALWAYS' , label: 'Всегда'}, {value: 'ENOUGH_PRIVILEGE' , label: 'При достаточном уровне привилегий'}, {value: 'NOT_ENOUGH_PRIVILEGE', label: 'При недостаточном уровне привилегий' } ] , description: 'Подтверждение прохода внешней системой' },
  { sectionID: 3, name: 'confirm_access_after_external_timeout', type: 'boolean', default_value: false, description: 'Разрешать доступ после истечения времени ожидания внешнего подтверждения' },
  { sectionID: 3, name: 'pin_code_additional_privilege', type: 'integer', default_value: 0, description: 'Величина добавочного уровня привилегий пин кода' },
  { sectionID: 3, name: 'on_guard_automation_point', type: 'boolean', default_value: false, description: 'Точка прохода используется для автопостановки на охрану личной точки сотрудника' },
  { sectionID: 3, name: 'on_guard_automation_entrance_is_b', type: 'boolean', default_value: false, description: 'Сторона В используется как вход для определения автопостановки на охрану' },
  { sectionID: 3, name: 'access_with_card_confirmation', type: 'enum', default_value: 'NEVER', default_label: 'Нет', values: [{value: 'NEVER' , label: 'Нет'}, {value: 'ALWAYS' , label: 'Всегда'}, {value: 'ENOUGH_PRIVILEGE' , label: 'При достаточном уровне привилегий'}, {value: 'NOT_ENOUGH_PRIVILEGE', label: 'При недостаточном уровне привилегий' } ] , description: 'Проход с подтверждением картой' },
  { sectionID: 3, name: 'low_privilege_access_confirmation', type: 'enum', default_value: 'NEVER', description: 'Проход с подтверждением кнопкой' },

  // Не используемые настройки (возможно и не нужные совсем)
  // { name: 'unclosed_sound_indication_timeout', type: 'integer', default_value: 0, description: 'Время оповещения о не закрытой двери, сек.' },
  // { name: 'minimal_privilage_to_cancel_apb', type: 'integer', default_value: 100, description: 'Минимальный уровень привилегий для отмены АПБ' },
  // { name: 'out_of_schedule_access_terra', type: 'string', default_value: '', description: 'Территория на которую разрешён проход вне расписания' },
  // { name: 'host_mode', type: 'boolean', default_value: false, description: 'Режим хозяина' },
]

const STATE_DSC = {
  'NORMAL': 'дежурный',
  'BLOCKED': 'заблокирована',
  'BLOCKED_SIDE_A':'заблокирована сторона А',
  'BLOCKED_SIDE_B':'заблокирована сторона B',
  'UNBLOCKED_SIDE_A':'разблокирована сторона А',
  'UNBLOCKED_SIDE_B':'разблокирована сторона B',
  'UNBLOCKED':'разблокирована',
  'GUARDED':'на охране'
}

const PARAMS_ARE_DEVICES = [
  'reader', 'button', 'remote_button', 'open_sensor', 'lock', 'side_a_reader', 'side_b_reader', 'side_a_open_sensor', 'side_b_open_sensor',
  'side_inner_open_sensor', 'side_inner_reader', 'side_a_lock', 'side_b_lock', 'side_b_card_box_reader', 'side_a_remote_button', 'side_b_remote_button', 'inside_remote_button',
  'side_a_sensor', 'side_b_sensor', 'up_lock', 'down_lock', 'side_b_card_box_lock', 'access_confirmed_relay', 'busy_indication_relay'
]

{
  const multi = db.multi()
  multi.del('access_point_ext_parameters')
  EXT_PARAMS.forEach(param => {
    let value = param.default_value
    if (typeof param.default_value === 'boolean') {
      value = param.default_value ? '1' : '0'
    }
    multi.hset('access_point_ext_parameters', param.name, value )
  })
  multi.exec((err, results) => {
    if (err) { return log.error(`Error setting extended access point parameters: ${err}`) }
    for (const res of results) {
      if (res instanceof redis.RedisError) {
        log.error(`Error setting extended access point parameters: ${res}`)
      }
    }
  })
}

// Handle automation
const client = mqtt.connect(config.mqtt_server)
client.on('connect', () => {
  client.subscribe('/' + config.serial + config.automation_topic, { qos: 2 }, err => {
    if (err) { log.critical(`Error subscribing to automation topic: ${err.messagae}`) }
    log.info(`Successfully subscribed to MQTT automation topic`)
  })
})

client.on('message', async (_topic, message) => {
  try {
    const event = JSON.parse(message)
    if (event.type === 'ACCESS POINT') {
      const point = await AccessPointModel.findById(event.access_point)
      if (!point) { return }
      const data = { ...point.json() }
      data.state = event.state
      try {
        await point.update(data, event.source)
      } catch (err) {
        log.error(`Error setting access point ${event.access_point} state on automation: ${err.message}`)
      }

      // TODO EventSender.sendEvent - после тестирования сделать рефактор по входящим данным пользовател
      EventSender.sendEvent({
        reason: EventSender.EVENT_TYPE_INTERNAL_MODIFY_TOKEN,
        object_type: AccessPointModel.TYPE,
        object_id: point.uuid,
        object_name: `ТП "${point.name}"`,
        author_id: event.author_id,
        author_name: (event.data_?.staff?.surname + ' ' + event.data_?.staff?.name + ' ' + event.data_?.staff?.second_name) || event.author_name,
        author_type: event.author_type,
        author_link: event.data_?.staff?.uuid || ''
      })
    }
  } catch (err) {
    log.error(`Error handling access points automation command "${message}": ${err.message}`)
  }
})

// Sanely close mqtt connection
process.on('SkdClose', () => client.end())

/**
 * @class AccessPointModel represents access point
 * @alias AccessPointModel
 */
class AccessPointModel {
  /**
   * @typedef AccessPointModel.AccessPointParameters
   * @type {Object}
   * @property {string} uuid
   * @property {string} name
   * @property {string} side_a_reader          - side A reader UUID
   * @property {string} side_b_reader          - side B reader UUID
   * @property {string} side_a_terra           - side A territory
   * @property {string} side_b_terra           - side B territory
   * @property {string} side_inner_reader      - side inner reader UUID
   * @property {string} side_inner_open_sensor - internal state sensor
   * @property {string[]} devices              - attached devices including readers
   */

   /**
    * Access point object type
    * @type {string}
    * @readonly
    */
   static get TYPE() { return 'access_points' }

   /**
    * Model list key in db
    * @type {string}
    */
   static get LIST_KEY() { return 'access_points_all' }

   static get PARAMS_ARE_DEVICES() { return PARAMS_ARE_DEVICES }

   /**
    * Get all access points UUIDs
    * @return {Promise<string[]>} - access points UUIDs list
    */
   static readAllIds() {
     return Util.readModelList(db, 'access_points_all')
   }

  /**
   * Read all access points from database
   * @return {Promise<AccessPointModel.AccessPointParameters[]>} - promise with array of access points or error
   */
  static readAll() {
    return Util.listModels(db, 'access_points_all', `access_point:`, AccessPointModel, 'access point')
  }

  /**
   * Read all self access points from database
   * @param  {string=} serial - serial of controller for results filtering
   * @return {Promise<AccessPointModel.AccessPointParameters[]>} - promise with array of access points or error
   */
  static async readSelfAll(serial) {
    try {
      const accessPoints = await this.readAll()
      const selfPoints = []
      for (const point of accessPoints) {
        const key = `access_point_self:${point.data_.uuid}`
        const selfPoint = await new Promise((resolve, reject) => {
          db.hgetall(key, (err, result) => {
            if (err) {
              reject(new Error(`Error getting ${key} from db: ${err}`))
            }
            resolve(result)
          })
        })
        if (selfPoint !== null) {
          if (serial) {
            if (serial === selfPoint.controller) {
              selfPoints.push(point)
            }
          } else selfPoints.push(point)
        }
      }
      return selfPoints
    } catch (err) {
      return Promise.reject(err)
    }
  }

  /**
   * Read list of access points
   * @param  {string[]} points - access points UUIDs list
   * @return {Promise<AccessPointModel[]>}       promise with read models array
   */
  static async readList(points) {
    return Util.readModels(db, points.map(point => `access_point:${point}`), AccessPointModel, 'access point')
  }

  /**
   * Find access point by UUID
   * @param  {string} uuid - UUID to search
   * @return {Promise<AccessPointModel>}      promise with found access point or null or error
   */
  static findById(uuid) {
    return Util.readModel(db, `access_point:${uuid}`, AccessPointModel, 'access point')
  }

  /**
   * Get access points extended parameters description
   * @return {object} - extended parameters description
   */
  static getExtParamsDsc() {
    const ret = {}
    EXT_PARAMS.forEach(param => {
      ret[param.name] = param.default_value
    })
    ret.descriptions = EXT_PARAMS
    return ret
  }

  /**
   * Get access points extended parameters sections description
   * @return {object} - extended parameters sections description
   */
  static getExtParamsSectionsDsc() {
    return EXT_PARAMS_SECTIONS
  }

  /**
   * Get all access points
   * @return {array} - access points with alert_state - true
   */
  static filterPointsByAlertState(points) {
    const result = []
    points.forEach(point => {
      if (point.data_?.alert_state) result.push(point)
    })
    return result
  }

  /**
   * Read all subdevises for given point
   * @param {AccessPointModel} - Access point model
   * @param {boolean} - Include links to devices
   * @return {Promise<SubdeviceModel|null[]>} - promise with subdevice or null array
   */
  static async readPointDevices(point, includeLinks = true) {
    const devicesUuids = point.getDevicesList()
    if (includeLinks){
      const uniqeDevices = new Set(devicesUuids.map(uuid => `${uuid.split(':')[0]}:/link`))
      devicesUuids.push(...Array.from(uniqeDevices))
    }

    const promises = devicesUuids.map(deviceUuid => SubdeviceModel.findByAddr(...deviceUuid.split(':')))
    return Promise.all(promises)
  }

  /**
   * Get all access points with failure devices
   * @return {AccessPointModel[]} - access points which includes devices with error_satus
   */
  static async filterPointsByFailureState(points) {
    const devices = await Promise.all(points.map((point) => AccessPointModel.readPointDevices(point))).catch(err => {
      throw err
    })
    return points.filter((_, i) => devices[i].some(device => device.error_status))
  }

  /**
   * Creates default schemas of access points
   * @return {Promise} empty promise
   */
  static createDefault() {
    const promises = []
    for (const key in schemas) {
      const element = schemas[key]
      const promise = new Promise((resolve, reject) => {
        db.set(`access_points_schema:${key}`, JSON.stringify(element.schemas), function(err, reply) {
          if (err) {
            reject(err)
          } else {
            resolve(reply)
          }
        })
      })
      promises.push(promise)
    }
    return Promise.all(promises)
  }

  /**
   * Получает схему для данного типа точки доступа из Redis.
   * @param {string} type - Тип точки доступа (например, "single", "double", и т.д.).
   * @returns {Promise<Object>} Промис, который разрешается объектом JSON схемы для данного типа точки доступа.
   * @throws {Error} Если происходит ошибка при чтении из Redis.
   */
  static async getSchemaByType(type) {
    const mainSchema = await new Promise((resolve, reject) => {
      db.get(`access_points_schema:${type}`, function(err, reply) {
        if (err) {
          reject(err)
        } else {
          const schema = JSON.parse(reply)
          resolve(schema)
        }
      })
    })

    // Получить список модулей
    const moduleIds = await new Promise((resolve, reject) => {
      db.lrange(`skd_modules_list:${type}`, 0, -1, (err, reply) => {
        if (err) {
          reject(err)
        } else {
          resolve(reply)
        }
      })
    })

    // Проверить каждый модуль и добавить его схему в основную схему
    for (const id of moduleIds) {
      const moduleData = await new Promise((resolve, reject) => {
        db.hget(`skd_module:${id}`, 'access_point', (err, reply) => {
          if (err) {
            reject(err)
          } else {
            const module = JSON.parse(reply)
            resolve(module)
          }
        })
      })

      mainSchema[moduleData.id] = moduleData
    }

    return mainSchema
  }

  /**
   * Constructs new access point from AccessPointParameters.
   * @param {AccessPointModel.AccessPointParameters} data - access point parameters
   * @param {Object[]} extParams - additional extended parameters
   * @param {Object} schema - access point schema
   */
  constructor(data, extParams, schema = {}) {
    this.data_ = data
    this.data_.state = data.state || 'NORMAL'
    this.schema = schema
    if(!extParams) {
      this.extParams = EXT_PARAMS
    } else {
      // Convert and handle extended parameters
      this.extParams = extParams.map(param => ({
        name: param.key,
        type: ['string', 'boolean'].includes(param.type) ? param.type : 'integer',
        default_value: param.default,
        description: param.title,
        sectionID: EXT_PARAMS_SECTIONS.indexOf(param['x-block'])
      }))
    }
    if ('side_a_apb' in this.data_) {
      this.data_.side_a_apb = !!this.data_.side_a_apb
    }
    if ('side_b_apb' in this.data_) {
      this.data_.side_b_apb = !!this.data_.side_b_apb
    }
    this.data_.privilege = Number.parseInt(this.data_.privilege, 10)
    if (data.floors) {
      try {
        // TODO: @lazarevia обрати внимание тут какая-то борода, то объект, то строка
        this.data_.floors = typeof data.floors !== "string" ? JSON.stringify(data.floors) : data.floors
      } catch (err) {
        log.error(`Error parse access point floors ${err}`)
      }
    }

    // Handle extended parameters
    this.extParams.forEach(param => {
      const value = this.data_[param.name]
      if (value !== undefined) {
        switch (param.type) {
          case 'integer': this.data_[param.name] = Number.parseInt(value, 10); break
          case 'boolean': if (typeof value === 'string') { this.data_[param.name] = value === '1' } break
        }
      }
    })
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }
  /** @type {string} */
  get name() { return this.data_.name }
  /** @type {number|string|undefined} */
  get rev_id() { return this.data_.rev_id }
  /** @type {string} */
  get state() { return this.data_.state }

  /**
   * array of attached devices UUIDs
   * @type {string[]}
   */
  get devices() { return this.data_.devices }

  /**
   * Set data replication revision
   * @param {number|string} revision - access point revision
   * @returns {Promise} empty promise on success
   */
  setRevision(revision) {
    return new Promise((resolve, reject) => {
      db.hset('access_point:' + this.uuid, 'rev_id', revision, err => {
        if (err) { return reject(new Error(`Error setting revision to access point ${this.uuid}: ${err.message}`)) }
        resolve()
      })
    })
  }

  /**
   * Get all floors devices in lift as list
   * @return {string[]} devices list
   */
  getFloorsDevicesList(data) {
    const floors_devices = []
    const devices = { 'busy_indication_relay': true, 'button': true } // Список устройств на этаже
    const floors = typeof data.floors === "object" ? data.floors : JSON.parse(data.floors || "{}")
    for (const uuid in floors) {
      const floor = floors[uuid]
      for (const key in floor) {
        if(devices[key] && floor[key]) floors_devices.push(floor[key])
      }
    }
    return floors_devices
  }

  /**
   * Recursively get all devices from the schema
   * @param {Object} obj - object to search for devices
   * @return {string[]} devices list
   */
  getDevicesFromSchema(obj = this.schema) {
    let devices = [];
    for (const key in obj) {
      if (obj[key] && typeof obj[key] === 'object') {
        if (obj[key]['x-device-type'] && obj[key]['x-device-type'] !== 'controller') {
          devices.push(key);
        } else {
          devices = devices.concat(this.getDevicesFromSchema(obj[key]));
        }
      }
    }
    return devices;
  }

  /**
   * Get all devices as ids list
   * @return {string[]} devices list
   */
  getDevicesList() {
    const devices = []
    const data = this.data_

    const schemaDevices = this.getDevicesFromSchema()
    if(schemaDevices.length){
      return Array.from(new Set([...schemaDevices.map(device => this.data_[device]).filter(dev => !!dev), ...this.getFloorsDevicesList(data)]))
    }

    // TODO: Мертвый код???
    switch (data.type) {
      case 'single':
        devices.push(data.reader, data.button, data.lock, data.open_sensor, data.remote_button)
        break
      case 'double':
        devices.push(data.side_a_reader, data.side_b_reader, data.lock, data.open_sensor, data.remote_button)
        break
      case 'turnstile':
        devices.push(data.side_a_reader,data.side_b_reader, data.side_a_lock, data.side_b_lock,
                     data.side_a_open_sensor, data.side_b_open_sensor, data.side_a_remote_button, data.side_b_remote_button, data.inside_remote_button)
        break
      case 'turnstile_with_card_box':
        devices.push(data.side_a_reader, data.side_b_reader, data.side_a_lock, data.side_b_lock,
                     data.side_a_open_sensor, data.side_b_open_sensor, data.side_b_card_box_sensor,
                     data.side_b_card_box_reader, data.side_b_card_box_lock, data.side_a_remote_button, data.side_b_remote_button, data.inside_remote_button)
        break
      case 'mantrap':
        devices.push(data.side_a_reader, data.side_b_reader, data.side_inner_reader, data.access_confirmed_relay, data.side_inner_open_sensor, data.side_a_lock, data.side_b_lock,
                     data.side_a_open_sensor, data.side_b_open_sensor, data.side_b_card_box_sensor, data.busy_indication_relay,
                     data.side_b_card_box_reader, data.side_b_card_box_lock, data.side_a_remote_button, data.side_b_remote_button, data.inside_remote_button)
        break
      case 'barrier':
        devices.push(data.side_a_reader, data.side_b_reader, data.up_lock, data.down_lock, data.side_a_sensor,
                     data.side_b_sensor, data.remote_button, data.open_sensor, data.inside_remote_button, data.deny_remote_button)
        break
      case 'lift':
        devices.push(data.reader, data.side_inner_open_sensor, data.access_confirmed_relay, ...this.getFloorsDevicesList(data))
        break
    }

    return devices.filter(dev => !!dev)
  }

  /**
   * Create access point in db. Rejects error if access point already exists
   * @return {Promise}  empty promise or error
   */
  create() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('access-point/create.lua')
      // Handle ext params
      this.extParams.forEach(param => {
        const value = this.data_[param.name]
        if (value !== undefined && param.type === 'boolean') {
          this.data_[param.name] = value ? '1' : '0'
        }
      })
      if (sha) {
        const dataStr = JSON.stringify(this.data_), devListStr = JSON.stringify(this.getDevicesList())
        db.evalsha(sha, 1, this.uuid, dataStr, devListStr, (err, res) => {
          if (err) { reject(new Error(`Error creating access point ${this.uuid}: ${err}`)); return }
          if (res) {
            if (res === 'ok') {
              replicator.replicate('access-point/create.lua', [this.uuid], [dataStr, devListStr])
                .catch(err => log.error(`Error replicating "${this.uuid}" with 'access-point/create.lua': ${err.message}`))
              replicator.onAccessPointUpdate(this.uuid)
              configurator.sendRequest({ type: 'RELOAD HAL ACCESS POINTS LIST' })
              resolve()
            } else {
              reject(new RequestError(400, res[1]))
            }
          } else {
            reject(new RequestError(409, `Access point ${this.uuid} already exists`))
          }
        })
      } else {
        reject(new Error(`'access-point/create.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Update access point data
   * @param  {AccessPointModel.AccessPointParameters} data - updated parameters
   * @param  {string} [source]                             - update source
   * @param extParams
   * @param schema
   * @return {Promise}                                     empty promise or error
   */
  async update(data, source, extParams, schema) {
    data.rev_id = Number.parseInt(this.data_.rev_id, 10) + 1
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('access-point/update.lua')
      if (sha) {
        const update = new AccessPointModel(data, extParams, schema)
        // Handle ext params
        this.extParams.forEach(param => {
          const value = data[param.name]
          if (value !== undefined && param.type === 'boolean') {
            data[param.name] = value ? '1' : '0'
          }
        })

        const dataStr = JSON.stringify(data);
        const devListStr = JSON.stringify(update.getDevicesList())
        const oldDevListStr = JSON.stringify(this.getDevicesList())
        // Pass the devices list if schema is defined, otherwise pass nil
        const devicesListStr = schema ? JSON.stringify(update.getDevicesFromSchema()) : "[]"

        db.evalsha(sha, 1, this.uuid, dataStr, devListStr, oldDevListStr, devicesListStr, (err, res) => {
          if (err) { reject(new Error(`Error updating access point ${this.uuid}: ${err}`)); return }
          if (res) {
            if (res === 'ok') {
              // Generate notification on state changed
              if (this.data_.state !== data.state) {
                Notifier.notify(Notifier.WARN, `Точка прохода "${data.name}" переведена в режим "${STATE_DSC[data.state]}"`, Notifier.SRC_SERVICE, 'REST API сервер', 0, {
                  object_uuid: data.uuid
                })
                Notifier.notify(Notifier.INFO, `Изменение режима работы точки прохода`, Notifier.SRC_SERVICE, 'REST API сервер', 3005, {
                  state_from: this.data_.state,
                  state_to: data.state,
                  object_uuid: data.uuid
                })
              }
              this.data_ = data
              replicator.replicate('access-point/update.lua', [this.uuid], [dataStr, devListStr, oldDevListStr, devicesListStr])
                .catch(err => log.error(`Error replicating "${this.uuid}" with 'access-point/update.lua': ${err.message}`))
              replicator.onAccessPointUpdate(this.uuid, source)
              configurator.sendRequest({ type: 'RELOAD HAL ACCESS POINTS LIST' })
              resolve()
            } else {
              reject(new RequestError(400, res[1]))
            }
          } else {
            reject(new RequestError(409, `Access point ${this.uuid} already exists`))
          }
        })
      } else {
        reject(new Error(`'access-point/update.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Delete access point from db
   * @return {Promise} empty promise or error
   */
  async delete() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('access-point/delete.lua')
      if (sha) {
        const devices = this.getDevicesList()
        const devListStr = JSON.stringify(devices)

        log.info(`Clearing devices: ${JSON.stringify(devices)}`)
        db.evalsha(sha, 1, this.uuid, devListStr, (err, res) => {
          if (err) { reject(new Error(`Error deleting access point ${this.uuid}: ${err}`)); return }
          if (res) {
            if (res === 'ok') {
              replicator.replicate('access-point/delete.lua', [this.uuid], [devListStr])
                .catch(err => log.error(`Error replicating "${this.uuid}" with 'access-point/delete.lua': ${err.message}`))
              replicator.onAccessPointUpdate(this.uuid)
              configurator.sendRequest({ type: 'RELOAD HAL ACCESS POINTS LIST' })
              resolve()
            } else {
              reject(new RequestError(400, res))
            }
          } else {
            reject(new RequestError(409, `Access point ${this.uuid} already exists`))
          }
        })
      } else {
        reject(new Error(`'access-point/delete.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Get access point JSON representation
   * @return {AccessPointModel.AccessPointParameters}
   */
  json() {
    const ret = { ...this.data_ }
    if(ret.floors) ret.floors = JSON.parse(ret.floors)
    if(FROM_BOOLEAN_TO_ENUM_MAP[ret.external_access_confirmation] ) {
      ret.external_access_confirmation = FROM_BOOLEAN_TO_ENUM_MAP[ret.external_access_confirmation]
    }
    if(FROM_BOOLEAN_TO_ENUM_MAP[ret.low_privilege_access_confirmation] ) {
      ret.low_privilege_access_confirmation = FROM_BOOLEAN_TO_ENUM_MAP[ret.low_privilege_access_confirmation]
    }
    delete ret.rev_id
    return ret
  }
}

module.exports = AccessPointModel
