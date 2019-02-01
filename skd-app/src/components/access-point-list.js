'use strict'
import m from 'mithril'
import AccessPointModel from '../models/access-point'
import AccessPointEdit from './access-point-edit'
import DeviceModel from '../models/device'

export default class AccessPointList {
  constructor() {
    this.points_ = []
    this.readers_ = []
    this.nonReaders_ = []
  }

  set success(message) {
    m.render(document.getElementById('status_container'), m('.alert.alert-success', { role: 'alert' }, message))
  }

  set error(message) {
    m.render(document.getElementById('status_container'), m('.alert.alert-danger', { role: 'alert' }, message))
  }

  onAccessPointDelete(point) {
    this.points_ = this.points_.filter(value => { return value.uuid !== point.uuid })
    this.success = `Точка прохода ${point.name} успешно удалена`
  }

  oncreate() {
    AccessPointModel.loadAll()
      .then(points => {
        this.points_ = points
        if (!points.length) {
          this.success = 'Нет точек прохода'
        }
        return DeviceModel.loadAll()
      })
      .then(devices => {
        this.readers_ = []
        this.nonReaders_ = []
        devices.forEach(device => {
          if (device.type === 'reader') {
            this.readers_.push(device)
          } else {
            this.nonReaders_.push(device)
          }
        })
      })
      .catch(err => {
        this.error = `Ошибка при загрузке данных: ${err}`
        m.redraw()
      })
  }

  view() {
    return m('access_point_list', [
      m('#status_container'),
      this.points_.map(point => {
        return[ m(AccessPointEdit, {
          access_point: point,
          readers: this.readers_,
          non_readers: this.nonReaders_,
          delete_callback: point => { this.onAccessPointDelete(point) },
        }), m('br')]
      })
    ])
  }
}
