import m from 'mithril'
import genUuid from 'uuid/v1'
import AbstractAccessPointHTML from './abstract-access-point-html'
import EXT_PARAMS from './ext-params'
import AuthService from '../../../../services/auth'
import Util from '../../../../utils/util'
import AccessPointAlgorithms from '../../algorithms/algorithms'

export default class AbstractAccessPoint extends AbstractAccessPointHTML {
  get states() {
    return {
      NORMAL: 'Дежурный',
      BLOCKED: 'Заблокирована',
      BLOCKED_SIDE_A: 'Заблокирована со стороны A',
      BLOCKED_SIDE_B: 'Заблокирована со стороны B',
      UNBLOCKED: 'Разблокирована',
      GUARDED: 'На охране'
    }
  }

  get types() {
    return {
      single: 'Односторонняя',
      double: 'Двусторонняя',
      turnstile: 'Турникет',
      turnstile_with_card_box: 'Турникет с картоприёмником',
      mantrap: 'Шлюз',
      barrier: 'Шлагбаум',
      lift: 'Лифт'
    }
  }

  get algorithms() {
    const algorithms = {}
    for (const key in AccessPointAlgorithms[this.type]) {
      algorithms[AccessPointAlgorithms[this.type][key].value] = AccessPointAlgorithms[this.type][key].name
    }
    return algorithms
  }

  get identification_methods() {
    return {
      card: 'по карте',
      card_and_pin: 'по карте и пин коду',
      card_or_pin: 'по карте или пин коду',
      bio: 'по биометрии',
      multi_factor: 'многофакторная авторизация'
    }
  }

  get card_box_types() {
    return {
      taking: 'с забором карты',
      returning: 'с возвратом карты'
    }
  }

  // Почти у всех точек только default: 'Стандартный', кроме "Шлюза"
  // TODO удалить метод при переходе на алгоритмы
  get modes() { return { default: 'Стандартный' } }

  // Дополнительные параметры
  get ext_params() { return EXT_PARAMS }

  // Весь список устройств со всех точек
  get devices() {
    return [
      'reader', 'lock', 'open_sensor', 'button', 'remote_button',
      'side_a_reader', 'side_a_lock', 'side_a_sensor', 'side_a_open_sensor', 'side_a_remote_button',
      'side_b_reader', 'side_b_lock', 'side_b_sensor', 'side_b_open_sensor', 'side_b_remote_button',
      'side_b_card_box_reader', 'side_b_card_box_lock', 'side_b_card_box_sensor',
      'side_inner_reader', 'side_inner_open_sensor', 'deny_remote_button',
      'inside_remote_button',
      'up_lock', 'down_lock'
    ]
  }

  constructor(point, pointsData) {
    super()
    this.point = point || {
      uuid: genUuid(), type: 'single', name: '', privilege: 1, state: 'NORMAL'
    }
    this.vnode = {}

    // if (this.point.type === 'lift') {
    //   // floors уникальное свойство, где хранятся динамические данные по этажам лифта в формате JSON в БД и объектом на клиенте (преобразование из объекта в JSON происходит на сервере)
    //   this.point?.floors ? this.point.floors = JSON.parse(this.point.floors) : this.point.floors = {}
    // }

    console.log(this.point)

    this.data = pointsData || {
      zona: [],
      floor: [],
      building: [],
      sorted_devices_by_controller: {},
      devices: {
        inputs: [],
        readers: [],
        locks: []
      },
      lpr: [], // lpr - устройства распознования номеров
      sorted_lpr_by_name: {},
      points: { uuid: {}, name: {} }
    }

    this.points = pointsData?.points || { uuid: {}, name: {} }

    // Поддержка старых записей в БД, где в точке не указывался контроллер, а динамечиский устанавливался из данных устройств точки
    if (!this.point.controller) this.point.controller = this.findPointController(this.getAllDevices())
  }

  oninit(vnode) {
    this.vnode.reloadPoints = vnode.attrs.reloadPoints
    this.vnode.getPointsData = vnode.attrs.getPointsData
    this.vnode.updatePointsData = vnode.attrs.updatePointsData
    this.vnode.changeShownElements = vnode.attrs.changeShownElements

    // Обновляем данные, чтобы передать их в компонент фильтр
    this.vnode.updatePointsData(this.data)
  }

  /**
   Terra
   */
  getZoneControll(side) {
    const anotherSide = side === 'side_a_terra' ? 'side_b_terra' : 'side_a_terra'
    return `${this.point[side]?.split(':')[0]} -> ${this.point[anotherSide]?.split(':')[0]}`
  }
  /** ********* */

  /**
   Ext params
   */
  getPointExtParams() {
    const result = []
    for (const key in this.point) if (this.ext_params[key]) result.push(key)
    return result
  }

  getFreeExtParams() {
    const ext_params = { ...this.ext_params }
    for (const key in this.point) if (this.ext_params[key]) delete ext_params[key]
    return Object.keys(ext_params)
  }

  sortExtParamsBySectionID(ext_params) {
    const result = {}
    ext_params.forEach(ext_param => {
      const val = this.ext_params[ext_param]
      result[val.sectionID] ? result[val.sectionID].push(val) : result[val.sectionID] = [val]
    })
    return result
  }

  showExtParams(event) {
    const el = event.target.closest('.access-point')
    el.classList.add('access-point__ext-params-free-show')
  }

  hideExtParams(event) {
    const el = event.target.closest('.access-point')
    if (el) el.classList.remove('access-point__ext-params-free-show')
  }

  addExtParam(event) {
    const el = event.target.closest('[data-ext-param]')
    if (el) {
      const ext_param = el.getAttribute('data-ext-param')
      const ext_param_default_value = this.ext_params[ext_param].default_value
      this.point[ext_param] = ext_param_default_value
    }
  }

  deleteExtParams(event) {
    const el = event.target.closest('[data-ext-param]')
    if (el) {
      const ext_param = el.getAttribute('data-ext-param')
      delete this.point[ext_param]
    }
  }
  /** ********* */

  /**
   Devices
   */
  findPointController(devices) {
    for (const device of devices) {
      if (device.data_.access_point == this.point.uuid) return device.device_.data_.controller
    }
    return ''
  }

  getAllDevices() {
    return [...this.data.devices.inputs, ...this.data.devices.readers, ...this.data.devices.locks]
  }

  changeController(data) {
    // TODO проверить нужен ли new_controller или может хватит controller
    // const new_controller = data.new_controller
    const old_controller = data.old_controller
    const access_point_uuid = data.access_point_uuid
    console.log('before changeController', this.point)
    // Проход циклом по всем датчикам и удаление их из точки и очищении поля .data_.access_point = ''

    // if (new_controller) return
    this.clearSortedDevicesByAccessPointUUID({ access_point_uuid, controller: old_controller })
    this.clearPointDevices()
  }

  clearPointDevices() {
    this.point_devices.forEach(device => this.point[device] = '')
    if (this.point.type === 'lift') this.clearFloorsDevices()
  }

  // Совместить логику в названии контроллер и uuid точки прохода
  clearSortedDevicesByAccessPointUUID(data) {
    console.log('this.data.sorted_devices_by_controller[data.controller]', this.data.sorted_devices_by_controller[data.controller])
    const devices = this.data.sorted_devices_by_controller[data.controller] || ''
    if (devices) {
      Object.keys(devices).forEach(type => {
        devices[type].forEach(device => {
          if (device.access_point === data.access_point_uuid) device.access_point = ''
        })
      })
    }
  }

  clearFloorsDevices() {
    const devicesList = ['button', 'busy_indication_relay'] // список устройств на этаже
    for (const key in this.point.floors) {
      const floor = this.point.floors[key]
      devicesList.forEach(device => {
        if (floor[device]) {
          // this.clearDeviceByRedisValue(floor[device]) - TODO походу не надо
          floor[device] = '' // удаляем устройство из этажа
        }
      })
    }
    // 1.1 Получить ссылку на устройства данного контроллера
    // 1.2 проверить на наличие устройств из этого списка
    // 2. если есть, то очистить их в этаже и очистить в списке всех устройств
    // 2.1 пройтись по всем устройствам на поиск такого
    // 2.2 при нахождении и совпадении uuid точки и контроллера, очистить поле занятости
    // 2.3 очистить устройство в этаже
    //
  }

  clearDeviceByRedisValue(redis_value) {
    console.log('clearDeviceByName', redis_value)
    // Проходим по списку контроллеров
    for (const controller in this.data.sorted_devices_by_controller) {
      // Проходим по списку типов устройств в контроллере
      for (const deviceType in this.data.sorted_devices_by_controller[controller]) {
        this.data.sorted_devices_by_controller[controller][deviceType].forEach(device => {
          if (redis_value === device.redis_value) {
            console.log(device)
          }
        })
      }
    }
    // 1. пройтись по всем контроллерам
    // 2. в каждом контроллере пройтись по всем типам устройств
    // 3. во всех типах устройств проверить на совпадение redis_value и access_point, что они совпадают
    // 4. очистить эти два параметра
    // this.findDeviceByName()
  }

  findDeviceByName(name) {
    // const devices = this.data.sorted_devices_by_controller[data.controller] || ''
    console.log(this.data.sorted_devices_by_controller)
  }

  changeDevice(data) {
    // Переписать метод
    // 1. При добавлении нового устройства old_device у нас false
    // 2. При удалении старого устройства new_device у нас false
    // 3. (old_device?.controller && new_device?.controller) эта проверка получается странная и нужно пересмотреть идею проверок и самих переменных
    //
    //
    // Доработать очистку значения, если новое устройство пустота (просто удалили устройство)
    let old_device = data.old_device
    let new_device = data.new_device
    const remove_device = !new_device
    const add_device = !old_device
    const devices = this.data.sorted_devices_by_controller[data.controller] || ''
    if (devices) old_device = devices[data.device_type].find(device => (device.redis_value === old_device && device.controller === data.controller))
    if (devices) new_device = devices[data.device_type].find(device => (device.redis_value === new_device && device.controller === data.controller && !device.access_point))
    // Проверка на тип объект, что точки найдены (изначально значения строки)
    if (old_device?.controller && new_device?.controller) {
      old_device.access_point = ''
      new_device.access_point = data.access_point_uuid
    }
    if (remove_device && old_device) old_device.access_point = ''
    if (add_device && new_device) new_device.access_point = data.access_point_uuid
    console.log('old_device', old_device)
    console.log('new_device', new_device)
  }

  getFreeDevicesByController(controller, type) {
    let devices = this.data.sorted_devices_by_controller[controller] || ''
    if (devices) devices = devices[type].filter(device => !device.access_point)
    return devices || []
  }

  getCurrentDeviceForSelect(controller, type, value) {
    let devices = this.data.sorted_devices_by_controller[controller] || ''
    if (devices) devices = devices[type].filter(device => device.redis_value === value)
    return devices[0]
  }
  /** ********* */

  hideAccessPoints() {
    const points = document.querySelectorAll('.access-point')
    if (!(points || []).length) return
    // points.forEach(point => point.style.display = 'none')
    points.forEach(point => point.classList.remove('show-flex'))
  }

  showAccessPoint(uuid) {
    const point = document.getElementById(`access-point:${uuid}`)
    // if (point) point.style.display = 'flex'
    if (point) point.classList.add('show-flex')
  }

  hideAccessPointsTable() {
    const table = document.querySelector('.access-points-table')
    if (table) table.style.display = 'none'
  }

  scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  isPointExists(uuid) {
    return this.points.uuid[uuid]
  }

  /**
   Point in table
   */
  createPointInTable(point, index) {
    point = this.getPointValuesForTable(point.point)

    return m('tr', {
      onclick: () => {
        this.hideAccessPoints()
        this.hideAccessPointsTable()
        this.showAccessPoint(this.point.uuid)

        this.vnode.changeShownElements({ mode: 'point', point: this.point.uuid })
        this.scrollToTop()
      }
    }, [
      m('th', index + 1),
      m('td', point.name),
      m('td', point.type),
      m('td', point.privilege),
      m('td', point.building),
      m('td', point.floor),
      m('td', point.zone),
      m('td', { style: 'min-width: 135px;' }, point.terra_a),
      m('td', { style: 'min-width: 55px;' }, point.zk),
      m('td', { style: 'min-width: 135px;' }, point.terra_b),
    ])
  }

  getPointValuesForTable(point) {
    const name = point.name
    const type = this.types[point.type]
    const privilege = point.privilege
    // Оба значения point.terra || point.side_a_terra могут выдать false, но одно из них может не существовать и point.side_a_terra вернет undefined
    const terra = ((point.terra || point.side_a_terra) || '').split(':')
    const building = terra[2] || ''
    const floor = terra[1] || ''
    const zone = point.terra ? point.terra.split(':')[0] : ''
    const terra_a = point.side_a_terra ? point.side_a_terra.split(':')[0] : ''
    const terra_b = point.side_b_terra ? point.side_b_terra.split(':')[0] : ''
    // eslint-disable-next-line no-nested-ternary
    const zk = (point.side_a_apb && point.side_b_apb) ? '<->' : point.side_a_apb ? '->' : point.side_b_apb ? '<-' : ''

    return {
      name,
      type,
      privilege,
      building,
      floor,
      zone,
      terra_a,
      zk,
      terra_b
    }
  }
  /** ********* */

  /**
   * Create new access point on server
   * @return {Promise} empty promise or error
   */
  getAccessPointsMode(result = false) {
    return JSON.parse(localStorage.getItem('access_points_view_mode')) || result
  }

  create() {
    this.newPointSetDefaultValues()
    return m.request({
      method: 'POST',
      url: `/api/v1/access_points/${this.point.type}`,
      data: this.point,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => {
        this.vnode.reloadPoints()
        this.hideNewPointBlock(false)
        this.vnode.changeShownElements({ mode: 'point', point: this.point.uuid })
        this.clearNewPoint()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login') }
      })
  }

  save() {
    return m.request({
      method: 'PUT',
      url: `/api/v1/access_points/${this.point.type}/${this.point.uuid}`,
      data: this.point,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => {
        this.vnode.reloadPoints()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.vnode.reloadPoints()
      })
  }

  delete() {
    return m.request({
      method: 'DELETE',
      url: `/api/v1/access_points/${this.point.uuid}`,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => {
        const mode = this.getAccessPointsMode('table')
        this.vnode.reloadPoints()
        this.vnode.changeShownElements({ mode })
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.vnode.reloadPoints()
      })
  }

  async test() {
    console.log('TEST')
    await this.vnode.reloadPoints()
  }
}
