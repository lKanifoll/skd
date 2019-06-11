'use strict'
import m from 'mithril'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import ApExtParams from '../../models/access-point/access-points-ext-params'
import DeviceModel from '../../models/device'
import Status from '../status'

export default class AccessPointList {
  constructor() {
    this.points_ = []
    this.readers_ = []
    this.buttons_ = []
    this.locks_ = []
    this.openSensors_ = []
    this.apExtParams_ = new ApExtParams()

    this.filter_ = ''
    this.filteredPoints_ = []
    this.newPoint_ = AccessPointsFactory.createNew()

    this.status_ = new Status()
  }

  onAccessPointDelete(point) {
    this.points_ = this.points_.filter(value => value.uuid !== point.uuid)
    this.filteredPoints_ = this.filteredPoints_.filter(value => value.uuid !== point.uuid)
    this.status_.success = `Точка прохода ${point.name} успешно удалена`

    this.loadDevices()
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка при загрузке устройств: ${err.message}`
      })
  }

  async loadDevices() {
    const devices = await DeviceModel.loadAll()
    this.readers_ = []
    this.buttons_ = []
    this.locks_ = []
    this.open_sensors_ = []
    devices.forEach(device => {
      device.subdevices.forEach(subdev => {
        switch (subdev.type) {
          case 'reader': this.readers_.push(subdev); break
          case 'button': this.buttons_.push(subdev); break
          case 'lock': this.locks_.push(subdev); break
          case 'open_sensor': this.openSensors_.push(subdev); break
        }
      })
    })

    this.drawPoints()
  }

  oncreate() {
    m.mount(document.getElementById('ap_list_status_container'), this.status_)

    ApExtParams.load()
      .then(params => {
        this.apExtParams_ = params
        return AccessPointsFactory.loadAll()
      })
      .then(points => {
        this.points_ = points
        if (!points.length) {
          this.status_.success = 'Нет точек прохода'
        }
        this.filterPoints()
        return this.loadDevices()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка при загрузке данных: ${err.message}`
        m.redraw()
      })
  }

  filterPoints() {
    if (this.filter_) {
      this.filteredPoints_ = this.points_.filter(point => point.name.toLocaleLowerCase().includes(this.filter_.toLocaleLowerCase()))
    } else {
      this.filteredPoints_ = this.points_
    }

    this.drawPoints()
  }

  onAccessPointCreated() {
    this.points_.push(this.newPoint_)
    this.newPoint_ = AccessPointsFactory.createNew()
    this.loadDevices()
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка при загрузке устройств: ${err.message}`
      })
  }

  drawPoints() {
    m.mount(document.getElementById('points_list'), {
      view: () => {
        return [
          this.filteredPoints_.map(point => {
            return m('.mb-4.col-lg-6', [
              m(point.VIEW_CLASS, {
                access_point: point,
                readers: this.readers_,
                buttons: this.buttons_,
                locks: this.locks_,
                open_sensors: this.openSensors_,
                ext_params: this.apExtParams_,
                delete_callback: point => { this.onAccessPointDelete(point) },
              })
            ])
          }),
          m('.mb-4.col-lg-6', m(this.newPoint_.VIEW_CLASS, {
            on_type_changed: type => { this.newPoint_ = AccessPointsFactory.createNew(type) },
            on_created_cb: () => { this.onAccessPointCreated() },
            access_point: this.newPoint_,
            readers: this.readers_,
            buttons: this.buttons_,
            locks: this.locks_,
            ext_params: this.apExtParams_,
            open_sensors: this.openSensors_,
          }))
        ]
      }
    })
  }

  view() {
    return m('access_point_list', [
      m('#ap_list_status_container'),
      m('nav.navbar.navbar-light.bg-light.navbar-expand-lg.mb-4', [
        m('.input-group.my-2.col-lg-3', [
          m('.input-group-prepend', m('.input-group-text', m('i.fa.fa-search'))),
          m('input.form-control', {
            type: 'search',
            placeholder: 'Поиск по имени',
            oninput: m.withAttr('value', value => { this.filter_ = value; this.filterPoints() })
          })
        ]),
      ]), // nav
      m('.row#points_list')
    ])
  }
}
