import m from 'mithril'
import AccessPoints from '../../models/access-point-v2/access-point'
import DeviceModel from '../../models/device'
import Status from '../status'
import Tree from './tree'

export default class AccessPointState {
  constructor() {
    this.loading = false
    this.points = []
    this.tree = new Tree()
    this.status_ = new Status()
    this.treeData = []
    this.initialTreeData = []
  }

  oninit() {}

  onupdate() {
    this.tree = new Tree(this.treeData)
    m.redraw()
  }

  oncreate() {
    this.loadData()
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

  makePointsMap(points) {
    points.forEach(item => {
      this.treeData.push({
        label: item.name,
        state: 'n',
        uuid: item.uuid,
        inputs: this.getSensors('input', item.point),
        outputs: this.getSensors('output', item.point),
        readers: this.getSensors('reader', item.point)
      })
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
        result.push({
          id: point[key],
          address: dev.address,
          name: this.getSensorName(dev, address)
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

  searchAccessPointByName(value) {
    this.treeData = this.initialTreeData.map(a => ({ ...a }))
    if (value) {
      this.treeData = this.treeData.filter(item => item.label.toLowerCase().includes(value.toLowerCase()))
    }
  }

  renderFilterByNameInput() {
    return m('.row', (m('.col-6', m('input', {
      class: 'form-control mb-4',
      onchange: m.withAttr('value', value => {
        this.searchAccessPointByName(value)
      }),
      placeholder: 'Поиск по имени точки прохода'
    }))))
  }

  renderGroupingInput() {
    return m(m('.col-6', m('input', {
      class: 'form-control mb-4',
      onchange: m.withAttr('value', value => {
        this.searchAccessPointByName(value)
      }),
      placeholder: 'Поиск по имени точки прохода'
    })))
  }

  renderFilterPanel() {
    return m('div', [this.renderFilterByNameInput(),
      m('row', this.renderGroupingInput())])
  }

  view() {
    return m('monitoring', [m('h1', 'Состояние точек прохода'),
      this.renderFilterPanel(),
      this.tree.getTree('point')])
  }
}
