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

    this.filter_ = ''
    this.filteredPoints_ = []
  }

  set success(message) {
    m.render(document.getElementById('status_container'), m('.alert.alert-success', { role: 'alert' }, message))
  }

  set error(message) {
    m.render(document.getElementById('status_container'), m('.alert.alert-danger', { role: 'alert' }, message))
  }

  onAccessPointDelete(point) {
    this.points_ = this.points_.filter(value => value.uuid !== point.uuid)
    this.filteredPoints_ = this.filteredPoints_.filter(value => value.uuid !== point.uuid)
    this.success = `Точка прохода ${point.name} успешно удалена`
  }

  oncreate() {
    AccessPointModel.loadAll()
      .then(points => {
        this.points_ = points
        if (!points.length) {
          this.success = 'Нет точек прохода'
        }
        this.filterPoints()
        return DeviceModel.loadAll()
      })
      .then(devices => {
        this.readers_ = []
        this.nonReaders_ = []
        devices.forEach(device => {
          device.subdevices.forEach(subdev => {
            if (subdev.type === 'reader') {
              this.readers_.push(subdev)
            } else {
              this.nonReaders_.push(subdev)
            }
          })
        })
      })
      .catch(err => {
        this.error = `Ошибка при загрузке данных: ${err}`
        m.redraw()
      })
  }

  filterPoints() {
    if (!this.filter_) {
      this.filteredPoints_ = this.points_
      return
    }

    this.filteredPoints_ = this.points_.filter(point => point.name.toLocaleLowerCase().includes(this.filter_.toLocaleLowerCase()))
  }

  view() {
    return m('access_point_list', [
      m('#status_container'),
      m('.form-inline.mb-3.justify', [
        m('input.form-control', {
          type: 'text',
          placeholder: 'Фильтровать по имени',
          oninput: m.withAttr('value', value => { this.filter_ = value; this.filterPoints() })
        })
      ]),
      this.filteredPoints_.map(point => {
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
