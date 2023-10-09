import m from 'mithril'
import AccessPoints from '../../models/access-point-v2/access-point'
import DeviceModel from '../../models/device'
import Status from '../status'
import Tree from './tree'
import DropdownInputSearch from '../dropdown-input-search'
import SelectInput from '../common/controls/select-input'
import sse from '../../services/sse-listener'

export default class AccessPointState {
  constructor() {
    this.loading = false
    this.points = []
    this.tree = new Tree()
    this.status_ = new Status()
    this.treeData = []
    this.initialTreeData = []
    this.terraOptions = [{ key: 'building', value: 'Здание' },
      { key: 'floor', value: 'Этаж' }]
    this.selectedTerra = []
    this.filters = { status: '' }
    this.sseSensorJurnal = {}
    this.failure_state = {}
  }

  oninit() {}

  onupdate() {
    this.tree = new Tree(this.treeData)
    m.redraw()
  }

  async oncreate() {
    await this.loadFailurePoints()
    this.loadData()
    this.sseSubscribe()
  }

  onremove() {
    this.sseUnsubscribe()
  }

  sseSubscribe() {
    sse.subscribe('sensor_state_update', this.sseSensorHandler.bind(this))
    sse.subscribe('audit', this.sseAuditHandler.bind(this))
    sse.subscribe('failure', this.sseAlertsHandler.bind(this))
  }

  sseUnsubscribe() {
    sse.unsubscribe('sensor_state_update', this.sseSensorHandler.bind(this))
    sse.unsubscribe('audit', this.sseAuditHandler.bind(this))
    sse.unsubscribe('failure', this.sseAlertsHandler.bind(this))
  }

  sseSensorHandler(event) {
    event = JSON.parse(event)
    this.updateSubdevStateByAddress(event)
  }

  sseAuditHandler(event) {
    event = JSON.parse(event)
    if (event.reason === 'MODIFY_DATA' && event.object_type === 'access_points') {
      this.updateAccessPoint(event.object_id)
    }
  }

  sseAlertsHandler(event) {
    event = JSON.parse(event)
    this.updateAccessPointState(event)
  }

  updateAccessPointState(event) {
    const idx = this.initialTreeData.findIndex(elem => elem.uuid === event.access_point)
    this.initialTreeData[idx].state = event.is_failure_point ? 'W' : 'S'
    if (this.selectedTerra.length === 0) {
      const index = this.treeData.findIndex(elem => elem.uuid === event.access_point)
      this.treeData[index].state = event.is_failure_point ? 'W' : 'S'
    }
    if (this.selectedTerra.length === 1) {
      this.treeData.forEach(elem => {
        const index = elem.children.findIndex(item => item.uuid === event.access_point)
        if (index >= 0) {
          elem.children[index].state = event.is_failure_point ? 'W' : 'S'
        }
      })
    }
    if (this.selectedTerra.length === 2) {
      this.treeData.forEach(elem => elem.children.forEach(item => {
        const index = item.children.findIndex(i => i.uuid === event.access_point)
        if (index >= 0) {
          item.children[index].state = event.is_failure_point ? 'W' : 'S'
        }
      }))
    }
  }

  updateAccessPoint(uuid) {
    AccessPoints.loadByUuid(uuid)
      .then(point => {
        const newPointData = this.parsePointData(point)
        const idx = this.initialTreeData.findIndex(item => item.uuid === uuid)
        this.initialTreeData[idx] = newPointData
        if (this.selectedTerra.length === 0) {
          const index = this.treeData.findIndex(item => item.uuid === uuid)
          newPointData.isExpanded = this.treeData[index].isExpanded
          this.treeData[index] = newPointData
        }
        if (this.selectedTerra.length === 1) {
          this.treeData.forEach(elem => {
            const index = elem.children.findIndex(item => item.uuid === uuid)
            if (index >= 0) {
              newPointData.isExpanded = elem.children[index].isExpanded
              elem.children[index] = newPointData
            }
          })
        }
        if (this.selectedTerra.length === 2) {
          this.treeData.forEach(elem => elem.children.forEach(item => {
            const index = item.children.findIndex(i => i.uuid === uuid)
            if (index >= 0) {
              newPointData.isExpanded = item.children[index].isExpanded
              item.children[index] = newPointData
            }
          }))
        }
      })
  }

  addToJurnalSensorEvent(uuid) {
    this.sseSensorJurnal[uuid] = true
  }

  updateSubdevStateByAddress(event) {
    const updateState = point => {
      let index = -1
      switch (event.subdev_type) {
        case 'input':
          index = point.inputs.findIndex(input => input.sub_dev_full_addr === `${event.device_addr}${event.subdev_addr}`)
          if (index >= 0) {
            point.inputs[index].actual_state = `${event.state}`
          }
          break
        case 'lock':
          index = point.outputs.findIndex(input => input.sub_dev_full_addr === `${event.device_addr}${event.subdev_addr}`)
          if (index >= 0) {
            point.outputs[index].actual_state = `${event.state}`
          }
          break
        // case 'reader':
        //   index = point.readers.findIndex(input => input.sub_dev_full_addr === `${event.device_addr}${event.subdev_addr}`)
        //   if (index >= 0) {
        //     point.readers[index].actual_state = `${event.state}`
        //   }
        //   break
        default:
      }
      return false
    }
    if (this.selectedTerra.length === 0) {
      this.treeData.forEach(elem => updateState(elem))
    }
    if (this.selectedTerra.length === 1) {
      this.treeData.forEach(elem => elem.children.forEach(item => updateState(item)))
    }
    if (this.selectedTerra.length === 2) {
      this.treeData.forEach(elem => elem.children.forEach(item => item.children.forEach(i => updateState(i))))
    }
  }

  loadData() {
    this.loading_ = true
    AccessPoints.loadAll()
      .then(points => {
        this.points = points
        return DeviceModel.loadAll()
      }).then(devices => {
        this.devices = devices
        this.makePointsMap(this.points)
        this.tree = new Tree(this.treeData)
        this.loading = false
      })
      // .catch(err => {
      //   if (err.status === 401) { m.route.set('/login'); return }
      //   this.status_.error = `Не удалось загрузить данные: ${err.message}`
      //   this.loading = false
      // })
  }

  async loadFailurePoints() {
    const failurePoints = await AccessPoints.loadAllFailurePoints()
    failurePoints.forEach(({ uuid }) => {
      this.failure_state[uuid] = true
    })
  }

  parsePointData(point) {
    const terraInfo = point.terra ? point.terra.split(':') : ['']
    return {
      label: point.name,
      state: this.failure_state[point.uuid] ? 'W' : 'S',
      uuid: point.uuid,
      inputs: this.getSensors('input', point),
      outputs: this.getSensors('output', point),
      readers: this.getSensors('reader', point),
      room: terraInfo[0] ? terraInfo[0] : '',
      floor: terraInfo[1] ? terraInfo[1] : '',
      building: terraInfo[2] ? terraInfo[2] : ''
    }
  }

  makePointsMap(points) {
    this.treeData = []
    points.forEach(item => {
      this.treeData.push(this.parsePointData(item.point))
    })
    this.initialTreeData = this.treeData.map(a => ({ ...a }))
  }

  getSensors(type, point) {
    const result = []
    const uuidRegExp = /[a-z0-9-]*/
    const addressRegExp = /\/[a-z]*\/[0-9]/
    for (const key in point) {
      if (typeof point[key] === 'string' && point[key].includes(`/${type}/`)) {
        const uuid = uuidRegExp.exec(point[key])[0]
        const address = addressRegExp.exec(point[key])[0]
        const dev = this.findDevice(uuid)
        let normal_state = 'false'
        if ((key === 'open_sensor' && point[key] && address === addressRegExp.exec(point.open_sensor)[0])
        || (key === 'side_a_open_sensor' && point[key] && address === addressRegExp.exec(point.side_a_open_sensor)[0])
        || (key === 'side_b_open_sensor' && point[key] && address === addressRegExp.exec(point.side_b_open_sensor)[0])) {
          if (point.open_sensor_nc === false) {
            normal_state = 'false'
          } else {
            normal_state = 'true'
          }
        }
        result.push({
          id: point[key],
          address: dev.address,
          name: this.getSensorName(dev, address),
          sub_dev_full_addr: `${dev.address}${address}`,
          actual_state: this.getSensorActualState(dev, address),
          normal_state,
          access_point: point.uuid
        })
      }
    }

    return result
  }

  findDevice(uuid) {
    const index = this.devices.findIndex(item => item.uuid === uuid)
    return this.devices[index]
  }

  getSensorName(device, address) {
    const index = device.subdevices_.findIndex(item => item.address === address)
    return device.subdevices_[index].name
  }

  getSensorActualState(device, address) {
    const index = device.subdevices_.findIndex(item => item.address === address)
    return device.subdevices_[index].actual_state
  }

  searchAccessPointByName(value) {
    this.treeData = this.initialTreeData.map(a => ({ ...a }))
    if (value) {
      this.treeData = this.treeData.filter(item => item.label.toLowerCase().includes(value.toLowerCase()))
    }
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
        this.groupingByTerra()
        m.redraw()
      },
      accept_new_values: false,
    })
  }

  groupingByTerra() {
    if (this.selectedTerra.length) {
      if (this.selectedTerra.length === 1) {
        const group = this.groupBy(this.initialTreeData, this.selectedTerra[0].val)
        this.treeData = []
        for (const key in group) {
          this.treeData.push({ label: key || `Не указано - ${this.selectedTerra[0].title}`, children: group[key] })
        }
      } else {
        const group = this.groupBy(this.initialTreeData, 'building')
        this.treeData = []
        for (const key in group) {
          const subGroup = this.groupBy(group[key], 'floor')
          const temp = []
          for (const k in subGroup) {
            temp.push({ label: k || 'Не указано - этаж', children: subGroup[k] })
          }
          this.treeData.push({ label: key || 'Не указано - здание', children: temp })
        }
      }
    } else {
      this.treeData = this.initialTreeData.map(a => ({ ...a }))
    }
  }

  groupBy(array, key) {
    return array.reduce((result, x) => {
      (result[x[key]] = result[x[key]] || []).push(x)
      return result
    }, {})
  }

  renderFilterByAccessPointSelect() {
    return m('.col-4', m(SelectInput, {
      model: this.filters,
      model_prop: 'status',
      name: 'Фильтр по состоянию',
      css_class: 'mb-4',
      options: [{ value: 'ALL', name: 'Все точки' },
        { value: 'SUCCESS', name: 'Корректно работающие точки' },
        { value: 'ERRORS', name: 'Точки с ошибками' }],
      onchange: this.filterByState.bind(this)
    }))
  }

  filterByState() {
    this.treeData = this.initialTreeData.map(a => ({ ...a }))
    if (this.filters.status === 'SUCCESS') {
      this.treeData = this.treeData.filter(item => item.state === 'S')
    }
    if (this.filters.status === 'ERRORS') {
      this.treeData = this.treeData.filter(item => item.state === 'W')
    }
  }

  renderFilterByNameInput() {
    return m('.row', (m('.col-6', m('input', {
      class: 'form-control mb-4',
      oninput: m.withAttr('value', value => {
        this.searchAccessPointByName(value)
      }),
      placeholder: 'Поиск по имени точки прохода'
    }))))
  }

  renderGroupingInput() {
    return m('.col-4', this.createNewDropdownFilter({
      label: 'Группировать по',
      func_mode: 'multiselect',
      optionsList: this.terraOptions,
      val_cell: 'key',
      title_cell: 'value',
      filterName: 'selectedTerra',
    }))
  }

  renderFilterPanel() {
    return m('div', [this.renderFilterByNameInput(),
      m('.row', this.renderFilterByAccessPointSelect(), this.renderGroupingInput())])
  }

  view() {
    return m('monitoring', [m('h1', 'Состояние точек прохода'),
      this.renderFilterPanel(),
      this.tree.getTree('point')])
  }
}
