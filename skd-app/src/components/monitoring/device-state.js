import m from 'mithril'
import DeviceModel from '../../models/device'
import AccessPoints from '../../models/access-point-v2/access-point'
import Status from '../status'
import Tree from './tree'

export default class DeviceState {
  constructor() {
    this.devices = []
    this.loading = false
    this.points = new Map()
    this.tree = new Tree()
    this.status_ = new Status()
    this.treeData = []
  }

  oninit() {}

  oncreate() {
    this.loadData()
  }

  loadData() {
    this.loading_ = true
    AccessPoints.loadAll()
      .then(points => {
        points.forEach(point => { this.points.set(point.uuid, point.name) })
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

  makeDeviceMap(devices) {
    devices.forEach(item => {
      if (item.data_.serial_num !== '0') {
        this.treeData.push({
          label: `${item.data_.name} (${item.data_.serial_num})`,
          serial_num: item.data_.serial_num,
          state: '',
          children: [{
            label: 'Датчики',
            type: 'inputs',
            data: item.subdevices_
          }]
        })
      }
    })
    console.log(this.treeData)
  }

  view() {
    return m('monitoring', [m('h1', 'Состояние оборудования'), this.tree.getTree()])
  }
}
