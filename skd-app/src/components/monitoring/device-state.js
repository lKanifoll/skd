import m from 'mithril'
import DeviceModel from '../../models/device'
import AccessPoints from '../../models/access-point-v2/access-point'
import Status from '../status'
import Tree from './tree'
import SelectInput from '../common/controls/select-input'
import DropdownInputSearch from '../dropdown-input-search'
import sse from '../../services/sse-listener'

export default class DeviceState {
  constructor() {
    this.devices = []
    this.loading = false
    this.points = []
    this.tree = new Tree()
    this.status_ = new Status()
    this.treeData = []
    this.initialTreeData = []
    this.filters = { points: '', status: '' }
    this.search_points_value = ''
    this.selectedPoints = []
    this.sseSensorJurnal = {}
  }

  oninit() {}

  oncreate() {
    this.loadData()
    this.sseSubscribe()
  }

  onremove() {
    this.sseUnsubscribe()
  }

  onupdate() {
    this.tree = new Tree(this.treeData)
    m.redraw()
  }

  sseSubscribe() {
    sse.subscribe('sensor_state_update', this.sseSensorHandler.bind(this))
    sse.subscribe('audit', this.sseAuditHandler.bind(this))
  }

  sseUnsubscribe() {
    sse.unsubscribe('sensor_state_update', this.sseSensorHandler.bind(this))
    sse.unsubscribe('audit', this.sseAuditHandler.bind(this))
  }

  sseSensorHandler(event) {
    event = JSON.parse(event)
    // if (this.sseSensorJurnal[event.uuid]) return
    // this.addToJurnalSensorEvent(event.uuid)
    this.updateSubdevStateByAddress(event)
  }

  sseAuditHandler(event) {
    event = JSON.parse(event)
    if (event.reason === 'MODIFY_DATA' && event.object_type === 'access_points') {
      this.updateSubdevStateByAccessPoint(event.object_id)
    }
  }

  addToJurnalSensorEvent(uuid) {
    this.sseSensorJurnal[uuid] = true
  }

  updateSubdevStateByAccessPoint(uuid) {
    const update = (point, elem) => {
      let isClearPoint = false
      for (const key in point.point) {
        if (point.point[key] === elem.id) {
          elem.access_point = point.uuid
        }
      }
      isClearPoint = !Object.values(point.point).includes(elem.id)
      if (isClearPoint) { elem.access_point = ''; elem.access_point_name = '' }
    }
    AccessPoints.loadAll()
      .then(points => {
        this.points = points
        this.points.forEach(point => {
          point.key = point.uuid
          point.value = point.name
        })
        const index = this.points.findIndex(item => item.uuid === uuid)
        const point = this.points[index]
        this.treeData.forEach(controller => {
          controller.children.forEach((item, i) => {
            if (i === 0) {
              item.inputs.forEach(elem => {
                update(point, elem)
              })
              this.addAccessPointNames(item.inputs)
            } else {
              item.inputs.forEach(elem => {
                update(point, elem)
              })
              this.addAccessPointNames(item.inputs)
              item.outputs.forEach(elem => {
                update(point, elem)
              })
              this.addAccessPointNames(item.outputs)
              item.readers.forEach(elem => {
                update(point, elem)
              })
              this.addAccessPointNames(item.readers)
            }
          })
        })
      })
  }

  updateSubdevStateByAddress(event) {
    this.treeData.forEach(controller => {
      if (event.subdev_type === 'link') {
        if (controller.serial_num === event.controller) {
          if (event.device_addr === '/0') {
            controller.state = event.status === 'OK' ? 'S' : 'E'
            if (controller.state === 'E') {
              controller.children.forEach((e, i) => { if (i !== 0) e.state = 'n' })
            }
          } else {
            const devIndex = controller.children.findIndex(device => device.address === event.device_addr)
            controller.children[devIndex].state = event.status === 'OK' ? 'S' : 'E'
            if (controller.state === 'E') {
              controller.children[devIndex].state = 'n'
            }
          }
        }
      }
      if (controller.serial_num === event.controller) {
        if (event.device_addr === '/0') {
          const index = controller.children[0].inputs.findIndex(input => input.address === event.subdev_addr)
          if (index >= 0) {
            controller.children[0].inputs[index].actual_state = `${event.state}`
          }
        } else {
          const devIndex = controller.children.findIndex(device => device.address === event.device_addr)
          if (devIndex >= 0) {
            let index = -1
            switch (event.subdev_type) {
              case 'input':
                index = controller.children[devIndex].inputs.findIndex(input => input.address === event.subdev_addr)
                if (index >= 0) {
                  controller.children[devIndex].inputs[index].actual_state = `${event.state}`
                }
                break
              case 'lock':
                index = controller.children[devIndex].outputs.findIndex(input => input.address === event.subdev_addr)
                if (index >= 0) {
                  controller.children[devIndex].outputs[index].actual_state = `${event.state}`
                }
                break
              // case 'reader':
              //   index = controller.children[devIndex].readers.findIndex(input => input.address === event.subdev_addr)
              //   if (index >= 0) {
              //     controller.children[devIndex].readers[index].actual_state = `${event.state}`
              //   }
              //   break
              default:
            }
          }
        }
      }
      return false
    })
    if (event.subdev_type === 'link') {
      // TODO на основе модулей обновить статус контроллера
      this.treeData.forEach(controller => {
        controller.children.every((e, i) => {
          if (i !== 0) {
            if (e.state === 'E') {
              controller.state = 'W'
              return false
            } if (controller.state !== 'E') { controller.state = 'S' }
          }
          return true
        })
      })
    }
  }

  loadData() {
    this.loading_ = true
    AccessPoints.loadAll()
      .then(points => {
        this.points = points
        this.points.forEach(point => {
          point.key = point.uuid
          point.value = point.name
        })
        return DeviceModel.loadAll()
      })
      .then(devices => {
        this.devices = devices
        if (!this.devices.length) {
          this.status_.success = 'Нет подключённых устройств'
        }
        this.makeDeviceMap(this.devices)
        this.tree = new Tree(this.treeData)
        this.loading = false
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Не удалось загрузить данные: ${err.message}`
        this.loading = false
      })
  }

  addAccessPointNames(devices) {
    return devices.map(dev => {
      if (dev.access_point) {
        const result = this.points.filter(point => point.key === dev.access_point)
        if (result.length) {
          dev.access_point_name = result[0].value
          dev.normal_state = 'false'
          const regExp = /[a-zA-Z0-9-]*:/
          if ((result[0].point.open_sensor && dev.address === result[0].point.open_sensor.replace(regExp, ''))
            || (result[0].point.side_a_open_sensor && dev.address === result[0].point.side_a_open_sensor.replace(regExp, ''))
            || (result[0].point.side_b_open_sensor && dev.address === result[0].point.side_b_open_sensor.replace(regExp, ''))) {
            if (result[0].point.open_sensor_nc === false) {
              dev.normal_state = 'false'
            } else {
              dev.normal_state = 'true'
            }
          }
        }
      } return dev
    })
  }

  getLinkSensor(item) {
    return item.subdevices_.filter(i => i.data_.type === 'link')[0]
  }

  makeDeviceMap(devices) {
    devices.forEach((item,) => {
      if (item.data_.serial_num !== '0') {
        this.treeData.push({
          label: `${item.data_.name} (${item.data_.serial_num})`,
          serial_num: item.data_.serial_num,
          // eslint-disable-next-line no-nested-ternary
          state: this.getLinkSensor(item).status === 'OK' ? 'S' : 'E',
          children: [{
            label: 'Датчики',
            inputs: this.addAccessPointNames(item.subdevices_)
          }]
        })
      }
    })
    devices.forEach(item => {
      if (item.data_.serial_num === '0') {
        const index = this.treeData.findIndex(i => i.serial_num === item.controller)
        // eslint-disable-next-line no-nested-ternary
        this.treeData[index].state = this.treeData[index].state === 'E' ? 'E' : (this.getLinkSensor(item).status === 'OK' ? 'S' : 'W')
        this.treeData[index].children.push({
          label: item.data_.name,
          // eslint-disable-next-line no-nested-ternary
          state: this.treeData[index].state === 'E' ? 'n' : (this.getLinkSensor(item).status === 'OK' ? 'S' : 'E'),
          model: `${item.model_name} ${item.data_.sw_ver}`,
          address: item.address,
          inputs: this.addAccessPointNames(item.subdevices_.filter(i => i.data_.type === 'input' || i.data_.type === 'link' || i.data_.type === 'tamper')),
          outputs: this.addAccessPointNames(item.subdevices_.filter(i => i.data_.type === 'lock')),
          readers: this.addAccessPointNames(item.subdevices_.filter(i => i.data_.type === 'reader'))
        })
      }
    })
    this.initialTreeData = this.treeData.map(a => ({ ...a }))
  }

  searchDevicesByName(value) {
    this.treeData = this.initialTreeData.map(a => ({ ...a }))
    if (value) {
      // first level seach
      this.treeData = this.treeData.filter(item => item.label.toLowerCase().includes(value.toLowerCase()))
      // second level search
      if (this.treeData.length === 0) {
        this.treeData = this.initialTreeData.map(a => ({ ...a }))
        this.treeData = this.treeData.filter(item => {
          if (item.children) {
            const subItem = item.children.filter(elem => elem.label.toLowerCase().includes(value.toLowerCase()))
            item.children = subItem
            return !!subItem.length
          }
          return false
        })
      }
    }
  }

  filterByAccessPoint() {
    this.treeData = this.initialTreeData.map(a => ({ ...a }))
    if (this.selectedPoints.length) {
      this.treeData = this.treeData.filter(item => {
        item.children = item.children.filter(elem => {
          let result = false
          if (elem.inputs) {
            for (let i = 0; i < elem.inputs.length; i++) {
              for (let j = 0; j < this.selectedPoints.length; j++) {
                result = elem.inputs[i].access_point === this.selectedPoints[j].val
                if (result) return result
              }
            }
          }
          if (elem.outputs) {
            for (let i = 0; i < elem.outputs.length; i++) {
              for (let j = 0; j < this.selectedPoints.length; j++) {
                result = elem.outputs[i].access_point === this.selectedPoints[j].val
                if (result) return result
              }
            }
          }
          if (elem.readers) {
            for (let i = 0; i < elem.readers.length; i++) {
              for (let j = 0; j < this.selectedPoints.length; j++) {
                result = elem.readers[i].access_point === this.selectedPoints[j].val
                if (result) return result
              }
            }
          }
          return result
        })
        return !!item.children.length
      })
    }
  }

  filterByStatus() {
    this.treeData = this.initialTreeData.map(a => ({ ...a }))
    if (this.filters.status === 'SUCCESS') {
      this.treeData = this.treeData.filter(item => item.state === 'S')
    }
    if (this.filters.status === 'ERRORS') {
      this.treeData = this.treeData.filter(item => item.state === 'W')
    }
  }

  renderFilterByNameInput() {
    return m('.col-6', m('input', {
      class: 'form-control mb-4',
      oninput: m.withAttr('value', value => {
        this.searchDevicesByName(value)
      }),
      placeholder: 'Поиск по имени оборудования'
    }))
  }

  renderFilterByDeviceStatusSelect() {
    return m('.col-4', m(SelectInput, {
      model: this.filters,
      model_prop: 'status',
      name: 'Фильтр по состоянию',
      css_class: 'mb-4',
      options: [{ value: 'ALL', name: 'Все устройства' },
        { value: 'SUCCESS', name: 'Корректно работающие' },
        { value: 'ERRORS', name: 'Устройства с ошибками' }],
      onchange: this.filterByStatus.bind(this)
    }))
  }

  renderFilterByAccessPointSelect() {
    return m('.col-4', m(SelectInput, {
      model: this.filters,
      model_prop: 'points',
      name: 'Фильтр по точкам',
      css_class: 'mb-4',
      options: [{ value: 'ALL', name: 'Все устройства' },
        { value: 'WITH_AP', name: 'С точками прохода' },
        { value: 'WITHOUT_AP', name: 'Без точек прохода' }],
      onchange: this.filterByHaveAccessPoint.bind(this)
    }))
  }

  filterByHaveAccessPoint() {
    this.treeData = this.initialTreeData.map(a => ({ ...a }))
    if (this.filters.points === 'WITHOUT_AP') {
      this.treeData = this.treeData.filter(item => {
        item.children = item.children.filter(elem => {
          let result = false
          if (elem.inputs) {
            for (let i = 0; i < elem.inputs.length; i++) {
              for (let j = 0; j < this.selectedPoints.length; j++) {
                result = !elem.inputs[i].access_point
                if (result) return result
              }
            }
          }
          if (elem.outputs) {
            for (let i = 0; i < elem.outputs.length; i++) {
              for (let j = 0; j < this.selectedPoints.length; j++) {
                result = !elem.outputs[i].access_point
                if (result) return result
              }
            }
          }
          if (elem.readers) {
            for (let i = 0; i < elem.readers.length; i++) {
              for (let j = 0; j < this.selectedPoints.length; j++) {
                result = !elem.readers[i].access_point
                if (result) return result
              }
            }
          }
          return result
        })
        return !!item.children.length
      })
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
        this.filterByAccessPoint()
        m.redraw()
      },
      accept_new_values: false,
    })
  }

  renderAccessPointSelect() {
    return m('.col-4', this.createNewDropdownFilter({
      label: 'Точки прохода',
      func_mode: 'searchInput, multiselect',
      optionsList: this.points,
      val_cell: 'key',
      title_cell: 'value',
      filterName: 'selectedPoints',
      search_value: 'search_points_value',
    }))
  }

  renderFilterPanel() {
    return m('div', [
      m('.row', this.renderFilterByNameInput()),
      m('.row', [
        this.renderFilterByDeviceStatusSelect(),
        this.renderFilterByAccessPointSelect(),
        this.filters.points === 'WITH_AP' ? this.renderAccessPointSelect() : null
      ])])
  }

  view() {
    return m('monitoring', [m('h1', 'Состояние оборудования'),
      this.renderFilterPanel(),
      this.tree.getTree()])
  }
}
