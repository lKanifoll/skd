import genUuid from 'uuid/v1'
import m from 'mithril'
import AccessPointModel from '../../models/access-point-v2/access-point'
import AuthService from '../../services/auth'
import Util from '../../utils/util'

export default class AccessPoint extends AccessPointModel {
  constructor(point, points_data) {
    super(point)
    this.vnode = {}

    this.data = points_data || {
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

    // TODO сделать this.point_list -> points_data?.points дописать в APListModel
    this.point_list = points_data?.points || { uuid: {}, name: {} } // TODO пригодится в валидации на схожесть имен
    // Поддержка старых записей в БД, где в точке не указывался контроллер, а динамечиский устанавливался из данных устройств точки
    if (!this.point.controller) this.point.controller = this.findPointController(this.getAllDevices())
  }

  oninit(vnode) {
    this.vnode.reloadPoints = vnode.attrs.reloadPoints
    this.vnode.getPointsData = vnode.attrs.getPointsData
    this.vnode.updatePointsData = vnode.attrs.updatePointsData
    this.vnode.changeShownElements = vnode.attrs.changeShownElements
    this.vnode.createAccessPoint = vnode.attrs.createAccessPoint
    this.vnode.index = vnode.attrs.index

    // Обновляем данные, чтобы передать их в компонент фильтр
    this.vnode.updatePointsData(this.data)
  }

  /**
   Terra
   */
  getZoneControl(side) {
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
      if (result[val.sectionID]) result[val.sectionID].push(val)
      else result[val.sectionID] = [val]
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

  deleteExtParam(event) {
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
  changeMode(point, old_point) {
    const old_point_props = this.getAlgorithmProps(old_point.mode)
    const current_point_props = this.getAlgorithmProps(point.mode)
    this.clearRemovedPropsInPoint(point, old_point_props, current_point_props)
  }

  clearRemovedPropsInPoint(point, old_props, current_props) {
    const old_props_list = Object.keys(old_props)
    old_props_list.forEach(prop => {
      if (!current_props[prop]) {
        const device_redis_value = point[prop]
        const device = this.getDeviceInController(this.point.controller, device_redis_value)
        this.clearDevice(device)
        point[prop] = ''
      }
    })
  }

  getAlgorithmProps(mode) {
    const result = {}
    const props = []
    const algorithm = this.pointsAlgorithms[this.type][mode].algorithm
    const keys = Object.keys(algorithm)
    keys.forEach(key => { props.push(...algorithm[key]) })
    props.forEach(prop => { result[prop] = true })
    return result
  }

  findPointController(devices) {
    for (const device of devices) {
      if (device.data_.access_point === this.point.uuid) return device.device_.data_.controller
    }
    return ''
  }

  getAllDevices() {
    return [...this.data.devices.inputs, ...this.data.devices.readers, ...this.data.devices.locks]
  }

  changeController(access_point_uuid, controller) {
    this.clearSortedDevicesByAccessPointUUID(access_point_uuid, controller) // Удаляем все значения в this.data.sorted_devices_by_controller
    this.clearPointDevices() // Удаляем все значения в this.point
  }

  clearPointDevices() {
    // this.device_list -> массив со списком всех устройств точки
    this.device_list.forEach(device => { this.point[device] = '' })
    if (this.point.type === 'lift') this.clearAllFloorsDevices(this.point)
  }

  // Совместить логику в названии контроллер и uuid точки прохода
  clearSortedDevicesByAccessPointUUID(access_point_uuid, controller) {
    const devices = this.getControllerDevices(controller)
    if (devices) {
      const device_list = Object.keys(devices)
      device_list.forEach(type => {
        devices[type].forEach(device => {
          if (device.access_point === access_point_uuid) device.access_point = ''
        })
      })
    }
  }

  // clearFloorDevices(floor_uuid) {
  //   const device_list = ['button', 'busy_indication_relay']
  //   console.log('point.floors', this.point.floors)
  //   const floor = this.point.floors[floor_uuid]
  //   device_list.forEach(device => {
  //     if (floor[device]) {
  //       const device_redis_value = floor[device]
  //       const dev = this.getDeviceInController(this.point.controller, device_redis_value)
  //       this.clearDevice(dev)
  //       floor[device] = '' // удаляем устройство из этажа
  //     }
  //   })
  // }
  //
  // clearAllFloorsDevices() {
  //   // const devicesList = ['button', 'busy_indication_relay'] // список устройств на этаже (можно заменить на this.device_list, но следить, чтобы в этажах не было уникального названия устройства или добавить его в this.device_list)
  //   for (const floor_uuid in this.point.floors) {
  //     this.clearFloorDevices(floor_uuid)
  //   }
  // }

  changeDevice(data) {
    let new_device = ''
    let old_device = ''
    const devices = this.getControllerDevices(data.controller)

    if (devices) {
      new_device = this.getDeviceInController(data.controller, data.new_device_redis_value, data.device_type)
      old_device = this.getDeviceInController(data.controller, data.old_device_redis_value, data.device_type)
    }

    this.clearDevice(old_device)
    this.setNewDevice(new_device, data.access_point_uuid)
  }

  setNewDevice(device, access_point_uuid = '') {
    // device - ссылка на объект устройства в this.sorted_devices_by_controller, где свойство access_point отвечает за его занятость какой-либо точкой
    if (device) device.access_point = access_point_uuid
  }

  clearDevice(device) {
    // device - ссылка на объект устройства в this.sorted_devices_by_controller, где свойство access_point отвечает за его занятость какой-либо точкой
    if (device) device.access_point = ''
  }

  getControllerDevices(controller) {
    return this.data.sorted_devices_by_controller[controller] || ''
  }

  getDeviceInController(controller, value, device_type = false) {
    // Возвращаем ссылку на объект устройства в this.sorted_devices_by_controller
    let result = ''
    const devices = this.getControllerDevices(controller)
    if (!devices) return ''
    if (device_type) result = devices[device_type].find(device => (device.redis_value === value && device.controller === controller))
    else {
      const device_types = Object.keys(devices)
      device_types.forEach(type => {
        const dev = devices[type].find(device => (device.redis_value === value && device.controller === controller))
        if (dev) result = dev
      })
    }
    return result
  }

  getFreeDevicesInController(controller, type) {
    let freeDevices = []
    const devices = this.getControllerDevices(controller)
    if (devices && devices[type]) freeDevices = devices[type].filter(device => !device.access_point)
    return freeDevices
  }

  getCurrentDeviceForSelect(controller, type, value) {
    let currentDevice = false
    const devices = this.getControllerDevices(controller)
    if (devices && devices[type]) currentDevice = devices[type].find(device => device.redis_value === value)
    return currentDevice
  }
  /** ********* */

  hideAccessPoints() {
    const points = document.querySelectorAll('.access-point')
    if (!(points || []).length) return
    // points.forEach(point => point.style.display = 'none')
    // TODO всем классам, которые мы добавляем из js для логики сделать преставку js -> js-show-flex or js-show-point
    points.forEach(point => point.classList.remove('show-flex'))
  }

  showAccessPoint(uuid) {
    const point = document.getElementById(`access-point:${uuid}`)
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
    return this.point_list.uuid[uuid]
  }

  setPointColorInTable(state) {
    const states = {
      NORMAL: '',
      BLOCKED: 'table-danger',
      BLOCKED_SIDE_A: 'table-danger',
      BLOCKED_SIDE_B: 'table-danger',
      GUARDED: 'table-primary',
      UNBLOCKED: 'table-success',
    }
    return states[state] || ''
  }

  /**
   Point in table
   */
  createPointInTable(point) {
    point = this.getPointValuesForTable(point.point)
    const index = this.vnode.index

    return {
      view: () => m('tr', {
        class: this.setPointColorInTable(this.point.state),
        onclick: () => {
          this.hideAccessPoints()
          this.hideAccessPointsTable()
          // this.showAccessPoint(this.point.uuid)
          // создавать элемент ТП

          // this.vnode.changeShownElements({ mode: 'point', point: this.point.uuid })
          this.vnode.createAccessPoint(point.uuid)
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
    // return m('tr', {
    //   class: this.setPointColorInTable(this.point.state),
    //   onclick: () => {
    //     this.hideAccessPoints()
    //     this.hideAccessPointsTable()
    //     // this.showAccessPoint(this.point.uuid)
    //     // создавать элемент ТП
    //
    //     this.vnode.changeShownElements({ mode: 'point', point: this.point.uuid })
    //     // this.vnode.createAccessPoint(point.uuid)
    //     this.scrollToTop()
    //   }
    // }, [
    //   m('th', index + 1),
    //   m('td', point.name),
    //   m('td', point.type),
    //   m('td', point.privilege),
    //   m('td', point.building),
    //   m('td', point.floor),
    //   m('td', point.zone),
    //   m('td', { style: 'min-width: 135px;' }, point.terra_a),
    //   m('td', { style: 'min-width: 55px;' }, point.zk),
    //   m('td', { style: 'min-width: 135px;' }, point.terra_b),
    // ])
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

  // TODO создать 4 метода createPoint, clonePoint, updatePoint, deletePoint
  // TODO создать 3 метода create, update, delete, которые оборнуты в Промис
  // TODO для первых 4 методов использовать 3 новые
  // Вынести файл в Модель

  deletePoint() {
    const point = document.getElementById(`access-point:${this.point.uuid}`)
    const element = point.querySelector('.access-point__delete-point-window')
    if (element) element.style.display = 'flex'
  }

  clonePoint() {
    const point = document.getElementById(`access-point:${this.point.uuid}`)
    const element = point.querySelector('.access-point__clone-point-window')
    if (element) element.style.display = 'flex'
  }

  hideDeletePointBlock(e) {
    const element = e.target
    const block = element.closest('.access-point__delete-point-window')
    if (block) block.style.display = 'none'
  }

  hideClonePointBlock() {
    // const element = e.target
    // const block = element.closest('.access-point__clone-point-window')
    // if (block) block.style.display = 'none'

    const elements = document.querySelectorAll('.access-point__clone-point-window')
    if ((elements || []).length) elements.forEach(element => { element.style.display = 'none' })
  }

  async clone() {
    // TODO при нажатии на кнопку дейтсивя склонировать - скрывать сразу блок во избежание второго нажатия
    const name = this.point.name
    this.point.uuid = genUuid()
    this.point.name = `Новая точка прохода на основе ${name}`
    this.clearPointDevices()
    this.create22()
    this.hideClonePointBlock()
  }

  async createNewPoint() {
    this.setNewPointDefaultValues()
    this.create22()
  }

  // TODO сделать create Промисом и разделить его логики then у каждого свой в новой и клонированной точке
  create22() {
    // return m.request({
    //   method: 'POST',
    //   url: `/api/v1/access_points/${this.point.type}`,
    //   data: this.point,
    //   headers: { Authorization: `Bearer ${AuthService.token}` },
    //   extract: Util.extractor
    // })
    if (this.point.type === 'lift') {
      this.point.floors = JSON.stringify(this.point.floors)
    }
    this.create()
      .then(() => {
        this.vnode.reloadPoints()
        if (this.hideNewPointBlock) this.hideNewPointBlock(false)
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
    await this.vnode.reloadPoints()
  }

  /// //////////////////////////////////////////////////////////////////////////////////////////

  addFloor() {
    const uuid = genUuid()
    if (!this.point.floors) this.point.floors = {}

    this.point.floors[uuid] = {
      access_point_uuid: this.point.uuid,
      uuid,
      name: '',
      zona: '',
      floor: '',
      button: '', // device
      busy_indication_relay: '', // device
      privilege: 1,
      control: false
    }
  }

  clearFloorDevices(floor_uuid) {
    const device_list = ['button', 'busy_indication_relay']
    const floor = this.point.floors[floor_uuid]
    device_list.forEach(device => {
      if (floor[device]) {
        const device_redis_value = floor[device]
        const dev = this.getDeviceInController(this.point.controller, device_redis_value)
        this.clearDevice(dev)
        floor[device] = '' // удаляем устройство из этажа
      }
    })
  }

  clearAllFloorsDevices() {
    // const devicesList = ['button', 'busy_indication_relay'] // список устройств на этаже (можно заменить на this.device_list, но следить, чтобы в этажах не было уникального названия устройства или добавить его в this.device_list)
    for (const floor_uuid in this.point.floors) {
      this.clearFloorDevices(floor_uuid)
    }
  }

  deleteFloor(event) {
    const element = event.target.closest('.access-point__floor')
    const floor_uuid = element.getAttribute('data-floor')
    this.clearFloorDevices(floor_uuid)
    delete this.point.floors[floor_uuid]
  }

  /// ///////////////////////////////////////////////////////////////////////////////////////////////////////////////

  // view() {
  //   return m('div', { class: 'access-point', id: `access-point:${this.point.uuid}` }, [
  //     this.html({ html: 'html_header' }),
  //     m('.access-point__body', [
  //       // TODO сделать вызов метода из фабрики компонентов с передачей в нее this
  //       this.htmlRenderPointByAlgorithm(this.pointsAlgorithms[this.point.type][this.point.mode])
  //     ])
  //   ])
  // }

  view() {
    return m('div', { class: 'access-point', id: `access-point:${this.point.uuid}` }, [
      this.html({ html: 'html_header' }),
      m('.access-point__body', [
        // TODO сделать вызов метода из фабрики компонентов с передачей в нее this
        this.htmlRenderPointByAlgorithm(this.pointsAlgorithms[this.point.type][this.point.mode])
      ])
    ])
  }
}
