import m from 'mithril'
import AccessPoints from '../../models/access-point-v2/access-point'
import Status from '../status'
import Tree from './tree'

export default class AccessPointState {
  constructor() {
    this.loading = false
    this.points = []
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
        this.points = points
        this.makePointsMap(this.points)
        this.tree = new Tree(this.treeData)
        this.loading = false
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Не удалось загрузить данные: ${err.message}`
        this.loading = false
      })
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
  }

  getSensors(type, point) {
    const result = []
    for (const key in point) {
      if (typeof point[key] === 'string' && point[key].includes(`/${type}/`)) {
        result.push({
          id: point[key],
          address: '/1/1',
          name: 'OLOLO'
        })
      }
    }
    return result
  }

  view() {
    return m('monitoring', [m('h1', 'Состояние точек прохода'), this.tree.getTree('point')])
  }
}
