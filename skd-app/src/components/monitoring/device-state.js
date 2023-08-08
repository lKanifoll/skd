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
    this.treeData = [{
      label: 'Самый лучший контроллер (00001123)',
      state: 'S',
      children: [
        {
          label: '00001123: STR1-AP /1/1 модуль доступа',
          state: 'W',
          children: []
        },
        {
          label: '00001123: STR1-AP /2/1 модуль доступа',
          state: 'E',
          children: []
        }
      ]
    }, {
      label: '00002031: STR20-IP /0',
      state: 'S',
      children: [
        {
          label: '00002031: STR1-AP /1/1 модуль доступа',
          children: []
        },
        {
          label: '00002031: STR1-AP /2/1 модуль досупа',
          children: []
        }
      ]
    }]
    console.log(devices)
  }

  view() {
    return m('monitoring', [m('h1', 'Состояние оборудования'), this.tree.getTree()])
  }
}
