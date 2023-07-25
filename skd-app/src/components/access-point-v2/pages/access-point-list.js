import m from 'mithril'
import genUuid from 'uuid/v1'
import AuthService from '../../../services/auth'
import Util from '../../../utils/util'
import VpnMember from '../../../models/vpn-members'
import defaultValues from '../../../models/access-point-v2/default-values'
import AccessPointModel from '../../../models/access-point-v2/access-point'
import sse from '../../../services/sse-listener'
import DeviceModel from '../../../models/device'
import DropdownInputSearch from '../../dropdown-input-search'

export default class AccessPointPage {
  constructor() {
    this.sseAlertsJurnal = {}
    this.points_state = {}
    this.failure_state = {}
    this.isVisibleFilterPanel = false
  }

  oninit() {
    this.loadAllAP()
    this.loadFailurePoints()
    const newuuid = genUuid()
    this.newAccessPoint = {
      name: `Новая точка прохода ${newuuid}`,
      state: 'NORMAL',
      type: 'single',
      privilege: 1,
      uuid: newuuid
    }
    this.terras = {
      zones: [],
      floors: [],
      buildings: []
    }
    this.search_controller_value = ''
    this.selectedController = []
    this.search_device_value = ''
    this.selectedDevice = []
    this.search_modules_value = ''
    this.selectedModules = []
    this.search_building_value = ''
    this.selectedBuilding = []
    this.search_floor_value = ''
    this.selectedFloor = []
    this.loadDevicesInfo()
  }

  oncreate() {
    this.sseSubscribe()
  }

  onremove() {
    this.sseUnsubscribe()
  }

  async loadAllAP() {
    m.request({
      method: 'GET',
      url: '/api/v1/access_points',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    }).then(data => {
      this.apList = data
      this.getTerras()
      m.redraw()
    })
  }

  async loadFailurePoints() {
    const failurePoints = await AccessPointModel.loadAllFailurePoints()
    failurePoints.forEach(({ uuid }) => {
      this.failure_state[uuid] = true
    })
  }

  async createNewAccessPoint() {
    const requiredParams = this.getRequiredProps()[this.newAccessPoint.type]
    requiredParams.forEach(item => {
      this.newAccessPoint[item] = defaultValues[item]
    })
    m.request({
      method: 'POST',
      url: `/api/v1/access_points/${this.newAccessPoint.type}`,
      data: this.newAccessPoint,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    }).then(() => {
      m.route.set('/skd/access_points', { point: this.newAccessPoint.uuid })
    })
  }

  getModules(controller) {
    const result = this.devices.filter(item => item.controller === controller && item.data_.serial_num !== controller)
    this.modules = result.map(item => ({
      html_name: item.data_.name,
      redis_value: item.data_.uuid
    }))
    this.modules.unshift({
      html_name: '',
      redis_value: ''
    })
  }

  setControllerNames() {
    this.controllersObject.forEach(item => {
      const result = this.devices.filter(i => item.value === i.data_.serial_num)
      if (result.length > 0) { item.title = `${result[0].data_.name} (${result[0].data_.serial_num})` }
    })
  }

  async loadDevicesInfo() {
    this.controllers = await VpnMember.loadAll().then(data => data.members.map(member => member.serial)).catch(() => [])
    this.controllersObject = this.controllers.map(item => ({ value: item }))
    await this.getDevices()
    this.setControllerNames()
    this.sortDevicesByController(this.allDevices, this.controllers)
    if (sessionStorage.getItem('accessPointsFilters')) {
      const storage = JSON.parse(sessionStorage.getItem('accessPointsFilters'))
      this.selectedController = storage.selectedController
      this.selectedModules = storage.selectedModules
      this.selectedDevice = storage.selectedDevice
      this.selectedBuilding = storage.selectedBuilding
      this.selectedFloor = storage.selectedFloor
      if (this.selectedController.length === 1) {
        this.getModules(this.selectedController.val)
      }
      this.filterAccessPoins()
    }
  }

  sortDevicesByController(devices, controllers) {
    const result = {}

    const devicePattern = device => {
      const data = device.data_
      const dev = device.device_.data_

      return {
        access_point: data.access_point,
        type: data.type,
        controller: dev.controller,
        module: dev.serial_num === '0' ? dev.uuid : null,
        html_name: `${dev.name} -> ${data.name} (адрес ${data.address})`,
        redis_value: `${dev.uuid}:${data.address}`
      }
    }

    const setDevicesByController = () => {
      devices.forEach(device => {
        const controller = device.device_.controller
        if (!result[controller]) return
        if (result[controller]) result[controller].push(devicePattern(device))
        else result[controller] = [devicePattern(device)]
      })
    }

    controllers.forEach(controller => { result[controller] = [] })
    setDevicesByController()

    this.sorted_devices_by_controller = result
  }

  async getDevices() {
    const result = []
    this.devices = await DeviceModel.loadAll()

    this.devices.forEach(device => {
      device.subdevices.forEach(subdev => {
        if (subdev.data_.type !== 'link' && subdev.data_.type !== 'tamper') { result.push(subdev) }
      })
    })

    this.allDevices = result
  }

  getTerras() {
    const zones = []
    const floors = []
    const buildings = []
    this.apList.forEach((item) => {
      if (item.terra) {
        const values = item.terra.split(':')
        zones.push(values[0])
        floors.push(values[1])
        buildings.push(values[2])
      }
      if (item.side_a_terra) {
        const values = item.side_a_terra.split(':')
        zones.push(values[0])
        floors.push(values[1])
        buildings.push(values[2])
      }
      if (item.side_b_terra) {
        const values = item.side_b_terra.split(':')
        zones.push(values[0])
        floors.push(values[1])
        buildings.push(values[2])
      }
    })
    this.terras = { zones: [...new Set(zones)].filter(item => item), floors: [...new Set(floors)].filter(item => item), buildings: [...new Set(buildings)].filter(item => item) }
    this.terras = {
      zones: this.terras.zones.map(item => ({ value: item })),
      floors: this.terras.floors.map(item => ({ value: item })),
      buildings: this.terras.buildings.map(item => ({ value: item }))
    }
  }

  generateAccessPointsTable() {
    return m('div', { class: 'access-points-table', style: 'display:flex;' },
      m('table.table.table-bordered.shadow', [
        m('thead', [
          m('tr', [
            m('th', '#'),
            m('th', 'Имя'),
            m('th', 'Тип'),
            m('th', 'Уровень привилегий'),
            m('th', 'Здание'),
            m('th', 'Этаж'),
            m('th', 'Территория А'),
            m('th', 'ЗК'),
            m('th', 'Территория В')
          ])
        ]),
        // eslint-disable-next-line no-nested-ternary
        m('tbody', { style: 'cursor: pointer' }, this.filtredApList
          ? this.filtredApList.map((point, index) => this.generateAccessPointRow(point, index))
          : this.apList ? this.apList.map((point, index) => this.generateAccessPointRow(point, index)) : 'Нет точек прохода для отображения')
      ]))
  }

  setPointColorInTable(state) {
    const states = {
      NORMAL: '',
      BLOCKED: 'table-danger',
      BLOCKED_SIDE_A: 'table-danger',
      BLOCKED_SIDE_B: 'table-danger',
      GUARDED: 'table-primary',
      UNBLOCKED: 'table-success',
      UNBLOCKED_SIDE_A: 'table-success',
      UNBLOCKED_SIDE_B: 'table-success',
    }
    return states[state] || ''
  }

  getTypes() {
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

  getRequiredProps() {
    return {
      single: ['remote_button',
        'reader',
        'button',
        'terra',
        'lock',
        'open_sensor',
        'identification_method'],
      double: ['remote_button',
        'side_a_reader',
        'side_b_reader',
        'side_a_terra',
        'side_b_terra',
        'side_a_apb',
        'side_b_apb',
        'open_sensor',
        'lock',
        'side_a_identification_method',
        'side_b_identification_method'],
      turnstile: ['side_a_reader',
        'side_b_reader',
        'side_a_terra',
        'side_b_terra',
        'side_a_apb',
        'side_b_apb',
        'side_a_lock',
        'side_b_lock',
        'side_a_open_sensor',
        'side_b_open_sensor',
        'side_a_remote_button',
        'side_b_remote_button',
        'side_a_identification_method',
        'side_b_identification_method'],
      turnstile_with_card_box: ['side_a_reader',
        'side_b_reader',
        'side_b_card_box_reader',
        'side_b_card_box_lock',
        'side_b_card_box_sensor',
        'card_box_type',
        'side_a_terra',
        'side_b_terra',
        'side_a_apb',
        'side_b_apb',
        'side_a_lock',
        'side_b_lock',
        'side_a_open_sensor',
        'side_b_open_sensor',
        'side_a_remote_button',
        'side_b_remote_button',
        'side_a_identification_method',
        'side_b_identification_method'],
      mantrap: ['side_a_reader',
        'side_inner_reader',
        'access_confirmed_relay',
        'side_b_reader',
        'side_b_card_box_reader',
        'side_b_card_box_lock',
        'side_b_card_box_sensor',
        'card_box_type',
        'side_a_terra',
        'side_b_terra',
        'side_a_apb',
        'side_b_apb',
        'side_a_lock',
        'side_b_lock',
        'side_a_open_sensor',
        'side_b_open_sensor',
        'side_a_remote_button',
        'side_b_remote_button',
        'side_a_identification_method',
        'side_inner_identification_method',
        'side_b_identification_method'],
      barrier: ['side_a_reader',
        'side_b_reader',
        'side_a_terra',
        'side_b_terra',
        'side_a_apb',
        'side_b_apb',
        'up_lock',
        'down_lock',
        'side_a_sensor',
        'side_b_sensor',
        'open_sensor',
        'remote_button',
        'inside_remote_button',
        'deny_remote_button',
        'side_a_identification_method',
        'side_b_identification_method'],
      lift: ['reader',
        'side_inner_open_sensor',
        'access_confirmed_relay',
        'terra',
        'identification_method', 'floors']
    }
  }

  getStates(type) {
    let states = ''
    switch (type) {
      case 'lift':
        states = {
          NORMAL: 'Дежурный',
          BLOCKED_SIDE_A: 'Считыватель заблокирован',
          UNBLOCKED: 'Разблокирована',
          GUARDED: 'На охране',
        }
        break
      case 'single':
        states = {
          NORMAL: 'Дежурный',
          BLOCKED: 'Заблокирована',
          BLOCKED_SIDE_A: 'Считыватель заблокирован',
          BLOCKED_SIDE_B: 'Кнопка заблокирована',
          UNBLOCKED: 'Разблокирована',
          GUARDED: 'На охране'
        }
        break
      case 'turnstile':
      case 'turnstile_with_card_box':
        states = {
          NORMAL: 'Дежурный',
          BLOCKED: 'Заблокирована',
          BLOCKED_SIDE_A: 'Заблокирована со стороны А',
          BLOCKED_SIDE_B: 'Заблокирована со стороны B',
          UNBLOCKED: 'Разблокирована',
          UNBLOCKED_SIDE_A: 'Разблокирована со стороны А',
          UNBLOCKED_SIDE_B: 'Разблокирована со стороны В',
          GUARDED: 'На охране'
        }
        break
      default:
        states = {
          NORMAL: 'Дежурный',
          BLOCKED: 'Заблокирована',
          BLOCKED_SIDE_A: 'Заблокирована со стороны А',
          BLOCKED_SIDE_B: 'Заблокирована со стороны B',
          UNBLOCKED: 'Разблокирована',
          GUARDED: 'На охране'
        }
    }
    return states
  }

  getPointValuesForTable(point) {
    const name = point.name
    const type = this.getTypes()[point.type]
    const privilege = point.privilege
    const terra = ((point.terra || point.side_a_terra) || '').split(':')
    const building = terra[2] || ''
    const floor = terra[1] || ''
    const zone = point.terra ? point.terra.split(':')[0] : ''
    const terra_a = point.side_a_terra ? point.side_a_terra.split(':')[0] : ''
    const terra_b = point.side_b_terra ? point.side_b_terra.split(':')[0] : ''
    // eslint-disable-next-line no-nested-ternary
    const zk = (point.side_a_apb && point.side_b_apb) ? '<->' : point.side_a_apb ? '->' : point.side_b_apb ? '<-' : ''

    return {
      uuid: point.uuid,
      state: point.state,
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

  generateHeader() {
    return m('div.access-points__headers', { style: 'margin-bottom:20px; flex-direction: column;' }, [m('div', { style: 'display: flex;gap:10px;margin-bottom:10px;' }, [this.generateSearchInput(),
      this.generateBtnFilter(),
      this.generateBtnNewPoint()]),
    m('div', { style: `display:${this.isVisibleFilterPanel || sessionStorage.getItem('accessPointsFilters') ? 'block' : 'none'};` }, [this.generateFilterPanel()])
    ])
  }

  generateSearchInput() {
    return m('input', {
      class: 'access-point__field-input',
      style: 'border-radius: 4px',
      oninput: m.withAttr('value', value => {
        this.searchAccessPointByName(value)
      }),
      placeholder: 'Поиск по имени точки прохода'
    })
  }

  createNewDropdownFilter(prop) {
    return m(DropdownInputSearch, {
      val_cell: prop.val_cell || '',
      title_cell: prop.title_cell || '',
      optionsList: prop.optionsList,
      current_value: this[prop.filterName],
      search_value: this[prop.search_value],
      func_mode_: prop.func_mode,
      input_label_: prop.label,
      list_name: prop.filterName,
      on_input_cb: value => {
        this[prop.search_value] = value
        if (prop.funcSearch && this[prop.search_value]) {
          this[prop.funcSearch]()
        }
        m.redraw()
      },
      on_input_cb_2: value => {
        this[prop.filterName] = value
        if (prop.label === 'Контроллер' && this.selectedController.length === 1) {
          this.getModules(this.selectedController[0].val)
        }
        if (prop.label === 'Устройство' && this.selectedModules[0].val !== '') {
          this.selectAllDevicesModule()
        }
        m.redraw()
      },
      accept_new_values: false,
    })
  }

  getModuleDevices() {
    const result = this.sorted_devices_by_controller[this.selectedController[0].val].filter(item => item.module === this.selectedModules[0].val)
    return result
  }

  selectAllDevicesModule() {
    // const alldev = this.getModuleDevices()
    // alldev.forEach(item => this.selectedDevice.push({ val: item.value, title: item.title, seg: 0 }))
  }

  generateFilterPanel() {
    return m('div', [m('div', { style: 'display: flex;gap: 10px;margin-bottom:10px;' }, [this.createNewDropdownFilter({
      label: 'Контроллер',
      func_mode: 'searchInput, multiselect',
      optionsList: this.controllersObject,
      val_cell: 'value',
      title_cell: 'title',
      filterName: 'selectedController',
      search_value: 'search_controller_value',
    }),
    this.selectedController.length === 1 ? this.createNewDropdownFilter({
      label: 'Устройство',
      func_mode: '',
      optionsList: this.selectedController[0] ? this.modules : null,
      val_cell: 'redis_value',
      title_cell: 'html_name',
      filterName: 'selectedModules',
      search_value: 'search_modules_value',
    }) : null,
    this.selectedController.length === 1 ? this.createNewDropdownFilter({
      label: 'Периферия',
      func_mode: 'searchInput, multiselect',
      // eslint-disable-next-line no-nested-ternary
      optionsList: this.selectedController[0] ? (this.selectedModules.length === 1 && this.selectedModules[0].val !== ''
        ? this.getModuleDevices()
        : this.sorted_devices_by_controller[this.selectedController[0].val]) : null,
      val_cell: 'redis_value',
      title_cell: 'html_name',
      filterName: 'selectedDevice',
      search_value: 'search_device_value',
    }) : null]), m('div', { style: 'display: flex;gap: 10px;margin-bottom:10px;' }, [this.createNewDropdownFilter({
      label: 'Здание',
      func_mode: 'searchInput, multiselect',
      optionsList: this.terras.buildings.sort((a, b) => {
        if (a.value > b.value) {
          return 1
        }
        if (a.value < b.value) {
          return -1
        }
        return 0
      }),
      val_cell: 'value',
      title_cell: 'value',
      filterName: 'selectedBuilding',
      search_value: 'search_building_value',
    }),
    this.createNewDropdownFilter({
      label: 'Этаж',
      func_mode: 'searchInput, multiselect',
      optionsList: this.terras.floors.sort((a, b) => a.value - b.value),
      val_cell: 'value',
      title_cell: 'value',
      filterName: 'selectedFloor',
      search_value: 'search_floor_value',
    })]), m('div', { style: 'display: flex;gap: 10px;' }, [m('button', {
      class: 'button btn btn-outline-success',
      title: 'Применить фильтры',
      style: 'width:300px;',
      onclick: () => {
        this.filterAccessPoins()
        this.saveFilterInStorage()
      }
    }, 'Применить фильтры'),
    m('button', {
      class: 'button btn btn-outline-secondary',
      title: 'Очистить все фильтры',
      style: 'width:300px;',
      onclick: () => {
        this.clearFilter()
        if (sessionStorage.getItem('accessPointsFilters')) { this.clearFilterInStogage() }
      }
    }, 'Очистить все фильтры')])])
  }

  searchAccessPointByName(value) {
    this.filtredApList = this.isFiltred ? this.filtredApList : [...this.apList]
    this.filtredApList = this.filtredApList.filter((item) => item.name.toLowerCase().includes(value.toLowerCase()))
    this.isSearched = true
    this.generateAccessPointsTable()
  }

  filterAccessPoins() {
    let filtred = []
    this.filtredApList = this.isSearched ? this.filtredApList : [...this.apList]
    if (this.selectedController.length > 0) {
      for (let index = 0; index < this.selectedController.length; index++) {
        filtred.push(...this.filtredApList.filter(item => item.controller === this.selectedController[index].val))
      }
      this.filtredApList = filtred
      filtred = []
    }
    if (this.selectedController.length === 1 && this.selectedDevice.length > 0) {
      for (let index = 0; index < this.selectedDevice.length; index++) {
        filtred.push(...this.filtredApList.filter(item => {
          let result = false
          for (const key in item) {
            result = item[key] === this.selectedDevice[index].val
            if (result) break
          }
          return result
        }))
      }
      this.filtredApList = filtred
      filtred = []
    }
    if (this.selectedBuilding.length > 0) {
      for (let index = 0; index < this.selectedBuilding.length; index++) {
        filtred.push(...this.filtredApList.filter(item => {
          if (item.terra) {
            return item.terra.split(':')[2] === this.selectedBuilding[index].val
          }
          if (item.side_a_terra) {
            return item.side_a_terra.split(':')[2] === this.selectedBuilding[index].val
          }
          if (item.side_b_terra) {
            return item.side_b_terra.split(':')[2] === this.selectedBuilding[index].val
          }
          return false
        }))
      }
      this.filtredApList = filtred
      filtred = []
    }
    if (this.selectedFloor.length > 0) {
      for (let index = 0; index < this.selectedFloor.length; index++) {
        filtred.push(...this.filtredApList.filter(item => {
          if (item.terra) {
            return item.terra.split(':')[1] === this.selectedFloor[index].val
          }
          if (item.side_a_terra) {
            return item.side_a_terra.split(':')[1] === this.selectedFloor[index].val
          }
          if (item.side_b_terra) {
            return item.side_b_terra.split(':')[1] === this.selectedFloor[index].val
          }
          return false
        }))
      }
      this.filtredApList = filtred
      filtred = []
    }
    this.isFiltred = true
    this.generateAccessPointsTable()
  }

  clearFilter() {
    this.search_controller_value = ''
    this.selectedController = []
    this.search_modules_value = ''
    this.selectedModules = []
    this.search_device_value = ''
    this.selectedDevice = []
    this.search_building_value = ''
    this.selectedBuilding = []
    this.search_floor_value = ''
    this.selectedFloor = []
    this.filtredApList = null
    this.isFiltred = false
    this.isSearched = false
    this.generateAccessPointsTable()
    m.redraw()
  }

  saveFilterInStorage() {
    sessionStorage.setItem('accessPointsFilters', JSON.stringify({
      selectedController: this.selectedController,
      selectedModules: this.selectedModules,
      selectedDevice: this.selectedDevice,
      selectedBuilding: this.selectedBuilding,
      selectedFloor: this.selectedFloor,
      isFiltred: this.isFiltred,
      isSearched: this.isSearched
    }))
  }

  clearFilterInStogage() {
    sessionStorage.removeItem('accessPointsFilters')
  }

  generateBtnNewPoint() {
    return m('button', {
      class: 'button btn btn-outline-success',
      title: 'Добавить точку прохода',
      onclick: () => {
        const element = document.querySelector('.access-points-new-point')
        if (element) element.style.display = 'flex'
      }
    }, m('i.fas.fa-plus'))
  }

  generateBtnFilter() {
    return m('button', {
      class: `button btn ${this.isVisibleFilterPanel ? 'btn-outline-secondary' : 'btn-secondary'}`,
      title: this.isVisibleFilterPanel ? 'Скрыть панель фильтров' : 'Показать панель фильтров',
      onclick: () => {
        this.isVisibleFilterPanel = !this.isVisibleFilterPanel
      }
    }, m('i.fas.fa-filter'))
  }

  generateCreateNewApModal() {
    if (this.newAccessPoint) {
      const typesOption = []
      for (const key in this.getTypes()) {
        typesOption.push(m('option', { value: key, selected: key === this.newAccessPoint.type }, this.getTypes()[key]))
      }
      const statesOption = []
      for (const key in this.getStates(this.newAccessPoint.type)) {
        statesOption.push(m('option', { value: key, selected: key === this.newAccessPoint.state }, this.getStates(this.newAccessPoint.type)[key]))
      }
      return m('.access-points-new-point',
        m('.access-points-new-point__block', [
          m('.access-point__header.access-point__header--row', [
            m('h5.access-point__header-name', 'Новая точка прохода'), m('button.button.btn.btn-outline-dark', {
              onclick: (() => {
                const element = document.querySelector('.access-points-new-point')
                if (element) element.style.display = 'none'
              })
            }, m('i.fas fa-times'))
          ]),
          m('.access-points-new-point__content', [
            m('.access-point__field', [
              m('.access-point__field-name', 'Имя'),
              m('input.access-point__field-input', {
                value: this.newAccessPoint.name,
                oninput: m.withAttr('value', value => {
                  this.newAccessPoint.name = value
                })
              })
            ]),
            m('.access-point__field', [
              m('.access-point__field-name', 'Тип'),
              m('select.access-point__field-select', {
                onchange: m.withAttr('value', value => {
                  this.newAccessPoint.type = value
                })
              }, typesOption)
            ]),
            m('.access-point__field', [
              m('.access-point__field-name', 'Режим работы'),
              m('select.access-point__field-select', {
                onchange: m.withAttr('value', value => {
                  this.newAccessPoint.state = value
                })
              }, statesOption)
            ]),
            m('.access-point__field', [
              m('.access-point__field-name', 'Уровень привилегий'),
              m('input.access-point__field-input', {
                type: 'number',
                value: this.newAccessPoint.privilege,
                oninput: m.withAttr('value', value => {
                  this.newAccessPoint.privilege = Number(value)
                }),
                min: 1
              })
            ]),
            m('button.button.btn.btn-outline-success.btn-large.width-100.mt-1', { onclick: (() => { this.createNewAccessPoint() }) }, 'Создать')
          ])
        ]))
    } return null
  }

  setAlertState(access_point_uuid) {
    this.points_state[access_point_uuid] = true
    const element = document.querySelector(`[data-access-point-uuid-icon="${access_point_uuid}"]`)
    if (element) element.classList.add('access-point-list__add-warning')
  }

  removeAlertState(access_point_uuid) {
    this.points_state[access_point_uuid] = false
    const element = document.querySelector(`[data-access-point-uuid-icon="${access_point_uuid}"]`)
    if (element) element.classList.remove('access-point-list__add-warning')
  }

  sseAlertsHandler(event) {
    event = JSON.parse(event)
    if (this.sseAlertsJurnal[event.uuid]) return
    this.addToJurnalAlertEvent(event.uuid) // Что бы избежать срабатывания одного события дважды
    if (event.type === 'ALERT') this.setAlertState(event.access_point_uuid)
    if (event.type === 'INFO') this.removeAlertState(event.access_point_uuid)
  }

  checkAccessPointsByAlertState() {
    this.points_.forEach(access_point => {
      access_point = access_point?.data_
      if (access_point?.alert_state) this.setAlertState(access_point.uuid)
    })
  }

  sseSubscribe() {
    sse.subscribe('alerts', this.sseAlertsHandler.bind(this))
  }

  sseUnsubscribe() {
    sse.unsubscribe('alerts', this.sseAlertsHandler.bind(this))
  }

  addToJurnalAlertEvent(uuid) {
    this.sseAlertsJurnal[uuid] = true
  }

  generateAccessPointRow(point, index) {
    point = this.getPointValuesForTable(point)
    return m('tr', {
      class: this.setPointColorInTable(point.state),
      id: point.uuid,
      onclick: () => {
        sessionStorage.setItem('positionInAPList', window.scrollY)
        m.route.set('/skd/access_points', { point: point.uuid })
      }
    }, [
      m('th', index + 1),
      m('td.access-point-list__point-name', {
        class: this.points_state[point.uuid] || this.failure_state[point.uuid] ? 'access-point-list__add-warning' : '',
        'data-access-point-uuid-icon': point.uuid,
      }, [m('i.access-point-list__fa-exclamation-triangle.fas.fa-exclamation-triangle.text-danger'), point.name]),
      m('td', point.type),
      m('td', point.privilege),
      m('td', point.building),
      m('td', point.floor),
      point.zone ? m('td', { colspan: 3, style: { 'text-align': 'center' } }, point.zone)
        : [m('td', { style: 'min-width: 135px;' }, point.terra_a),
          m('td', { style: 'min-width: 55px;' }, point.zk),
          m('td', { style: 'min-width: 135px;' }, point.terra_b)],
    ])
  }

  view() {
    return m('access_points', [this.generateHeader(), this.generateCreateNewApModal(), this.generateAccessPointsTable(this.apList)])
  }
}
