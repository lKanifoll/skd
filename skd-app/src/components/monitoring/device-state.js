import m from 'mithril'
import DeviceModel from '../../models/device'
import AccessPoints from '../../models/access-point-v2/access-point'
import Status from '../status'
import Tree from './tree'

export default class DeviceState {
  constructor() {
    this.devices = []
    this.loading = false
    this.points = []
    this.tree = new Tree()
    this.status_ = new Status()
    this.treeData = []
    this.initialTreeData = []
  }

  oninit() {}

  oncreate() {
    this.loadData()
  }

  onupdate() {
    this.tree = new Tree(this.treeData)
    m.redraw()
  }

  loadData() {
    this.loading_ = true
    AccessPoints.loadAll()
      .then(points => {
        this.points = points.map(point => ({ key: point.uuid, value: point.name }))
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
        if (result.length) { dev.access_point_name = result[0].value }
      } return dev
    })
  }

  makeDeviceMap(devices) {
    devices.forEach(item => {
      if (item.data_.serial_num !== '0') {
        this.treeData.push({
          label: `${item.data_.name} (${item.data_.serial_num})`,
          serial_num: item.data_.serial_num,
          state: 'n',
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
        this.treeData[index].children.push({
          label: item.data_.name,
          state: 'n',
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

  renderFilterByNameInput() {
    return m('.row', (m('.col-6', m('input', {
      class: 'form-control mb-4',
      onchange: m.withAttr('value', value => {
        this.searchDevicesByName(value)
      }),
      placeholder: 'Поиск по имени оборудования'
    }))))
  }

  renderFilterPanel() {
    return m('div', [this.renderFilterByNameInput()])
  }

  view() {
    return m('monitoring', [m('h1', 'Состояние оборудования'),
      this.renderFilterPanel(),
      this.tree.getTree()])
  }
}
