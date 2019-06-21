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
    this.tableView_ = false
    this.selectedPoint_ = ''

    this.onClick_ = event => {
      if (this.selectedPoint_ && event.target.closest('[access_points_table]') === null) {
        this.selectedPoint_ = ''
        m.redraw()
      }
    }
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
    m.redraw()

    this.drawPoints()
  }

  oninit() {
    const tv = sessionStorage.getItem('access_point_list_table_view')
    this.tableView_ = tv === 'true'
  }

  oncreate() {
    m.mount(document.getElementById('ap_list_status_container'), this.status_)

    document.addEventListener('click', this.onClick_)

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

  onremove() {
    document.removeEventListener('click', this.onClick_)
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
    if (this.filteredPoints_ !== this.points_) {      
      this.filteredPoints_.push(this.newPoint_)
    }
    this.newPoint_ = AccessPointsFactory.createNew()
    if (this.tableView_) { this.selectedPoint_ = this.newPoint_.uuid }
    this.loadDevices()
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка при загрузке устройств: ${err.message}`
      })
  }

  createPointsTable() {
    return m('.container', [
      m('table.table.table-bordered.shadow', { access_points_table: true } ,[
        m('thead', [
          m('tr', [
            m('th', { scrope: 'col' }, '#'),
            m('th', { scrope: 'col' }, 'Имя'),
            m('th', { scrope: 'col' }, 'Тип'),
            m('th', { scrope: 'col' }, 'Уровень привилегий'),
            m('th', { scrope: 'col' }, 'Территория А'),
            m('th', { scrope: 'col' }, 'АПБ'),
            m('th', { scrope: 'col' }, 'Территория В'),
          ])
        ]),
        m('tbody', { style: 'cursor: pointer' }, [
          this.filteredPoints_.map((point, idx) => {
            if (this.selectedPoint_ === point.uuid) {
              return m('tr', [
                m(`td#selected_card_${point.uuid}`, {
                  colspan: 7,
                  oncreate: () => { document.getElementById(`selected_card_${point.uuid}`).scrollIntoView({ behavior: 'smooth', block: 'start' }) }
                }, m(point.VIEW_CLASS, {
                  access_point: point,
                  readers: this.readers_,
                  buttons: this.buttons_,
                  locks: this.locks_,
                  open_sensors: this.openSensors_,
                  ext_params: this.apExtParams_,
                  delete_callback: point => { this.onAccessPointDelete(point) },
                }))
              ])
            }
            let apb = ''
            if (point.type !== 'single') {
              if (point.side_a_apb && point.side_b_apb) { apb = '<->'}
              else if (point.side_a_apb) { apb = '->' }
              else if (point.side_b_apb) { apb = '<-' }
            }

            return m('tr', {
              onclick: event => {
                this.selectedPoint_ = point.uuid
                event.stopPropagation()
              }
            }, [
              m('th', { scope: 'row' }, idx + 1),
              m('td', point.name),
              m('td', point.human_type),
              m('td', point.privilege),
              point.type === 'single' ?
                m('td.text-center', { colspan: 3 }, point.terra) :
                [
                  m('td', point.side_a_terra),
                  m('td.text-center', apb),
                  m('td', point.side_b_terra)
                ],
            ])
          }), // map

          // New access point
          m('tr', {
            onclick: () => { this.selectedPoint_ = this.newPoint_.uuid; event.stopPropagation() }
          }, [
            this.selectedPoint_ === this.newPoint_.uuid ?
              m('td#new_point_card', {
                colspan: 7,
                oncreate: () => { document.getElementById('new_point_card').scrollIntoView({ behavior: 'smooth', block: 'start' }) }
              }, m(this.newPoint_.VIEW_CLASS, {
                on_type_changed: type => { this.newPoint_ = AccessPointsFactory.createNew(type); this.selectedPoint_ = this.newPoint_.uuid },
                on_created_cb: () => { this.onAccessPointCreated(); m.redraw() },
                access_point: this.newPoint_,
                readers: this.readers_,
                buttons: this.buttons_,
                locks: this.locks_,
                ext_params: this.apExtParams_,
                open_sensors: this.openSensors_,
              })) :
              m('th.text-center', { scope: 'row', colspan: 7 }, 'Создать новую')
          ])
        ]) // tbody
      ]) // table
    ])
  }

  createPointsCards() {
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

  drawPoints() {
    m.mount(document.getElementById('points_list'), {
      view: () => {
        return this.tableView_ ? this.createPointsTable() : this.createPointsCards()
      }
    })
  }

  view() {
    return m('div', { class: this.tableView_ ? 'container' : 'container-fluid' }, [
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
        this.tableView_ ?
          m('button.btn.btn-outline-dark', { onclick: () => { this.tableView_ = false; sessionStorage.setItem('access_point_list_table_view', this.tableView_.toString()) } }, m('i.fa.fa-table')):
          m('button.btn.btn-outline-dark', { onclick: () => { this.tableView_ = true; sessionStorage.setItem('access_point_list_table_view', this.tableView_.toString()) } }, m('i.fa.fa-bars'))
      ]), // nav
      m('.row#points_list')
    ])
  }
}
