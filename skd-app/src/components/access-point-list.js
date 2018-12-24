'use strict'
import m from 'mithril'
import AccessPointModel from '../models/access-point'
import AccessPointEdit from './access-point-edit'
import DeviceModel from '../models/device'

export default class AccessPointList {
  constructor() {
    this.points_ = []
    this.readers_ = []
    this.status_ = m('div')
  }

  set error(message) {
    this.status_ = m('div', { class: 'alert alert-danger', role: 'alert' }, message)
  }

  oncreate() {
    AccessPointModel.loadAll()
      .then(points => {
        this.points_ = points
        return DeviceModel.loadAll()
      })
      .then(devices => {
        this.readers_ = devices.filter(device => { return device.type === 'reader' })
      })
      .catch(err => {
        this.error = `Ошибка при загрузке данных: ${err}`
        m.redraw()
      })
  }

  view() {
    return m('access_point_list', [
      this.status_,
      this.points_.map(point => { return m(AccessPointEdit, { 'access_point': point, readres: this.readers_ }) })
    ])
  }
}
