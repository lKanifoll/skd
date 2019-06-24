'use strict'
import m from 'mithril'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import ApExtParams from '../../models/access-point/access-points-ext-params'
import DeviceModel from '../../models/device'
import Status from '../status'

function sortNumber(a, b) {
  if (a < b) { return -1 }
  if (a > b) { return 1 }
  if (a === b) { return 0 }
}

export default class AccessPointList {
  constructor() {
    this.points_ = []
    this.readers_ = []
    this.buttons_ = []
    this.locks_ = []
    this.openSensors_ = []
    this.apExtParams_ = new ApExtParams()
    this.floors_ = []
    this.filterFloor_ = null
    this.buildings_ = []
    this.filterBuilding_ = null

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

  onAccessPointSaved() {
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

        // Get floors and buildings
        this.floors_ = []
        this.buildings_ = []
        points.forEach(point => {
          if (this.floors_.find(floor => floor === point.floor) === undefined) {
            this.floors_.push(point.floor)
          }
          if (this.buildings_.find(building => building === point.building) === undefined) {
            this.buildings_.push(point.building)
          }
        })
        this.floors_.sort(sortNumber)
        this.buildings_.sort()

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
    if (!this.filter_ && this.filterFloor_ === null && this.filterBuilding_ === null) {
      this.filteredPoints_ = this.points_
      return
    }

    this.filteredPoints_ = this.points_
    if (this.filter_) {
      this.filteredPoints_ = this.filteredPoints_.filter(point => point.name.toLocaleLowerCase().includes(this.filter_.toLocaleLowerCase()))
    }
    if (this.filterFloor_ !== null) {
      this.filteredPoints_ = this.filteredPoints_.filter(point => point.floor === this.filterFloor_)
    }
    if (this.filterBuilding_ !== null) {
      this.filteredPoints_ = this.filteredPoints_.filter(point => point.building === this.filterBuilding_)
    }

    this.drawPoints()
  }

  onAccessPointCreated() {
    this.points_.push(this.newPoint_)
    if (this.filteredPoints_ !== this.points_) {
      this.filteredPoints_.push(this.newPoint_)
    }

    // Update floors
    if (this.floors_.find(floor => floor === this.newPoint_.floor) === undefined) {
      this.floors_.push(this.newPoint_.floor)
    }
    this.floors_.sort(sortNumber)
    if (this.buildings_.find(building => building === this.newPoint_.building) === undefined) {
      this.buildings_.push(this.newPoint_.building)
    }
    this.buildings_.sort()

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
            m('th', { scope: 'col' }, '#'),
            m('th', { scope: 'col' }, 'Имя'),
            m('th', { scope: 'col' }, 'Тип'),
            m('th', { scope: 'col' }, 'Уровень привилегий'),
            m('th', { scope: 'col' }, 'Здание'),
            m('th', { scope: 'col' }, 'Этаж'),
            m('th', { scope: 'col' }, 'Территория А'),
            m('th', { scope: 'col' }, 'АПБ'),
            m('th', { scope: 'col' }, 'Территория В'),
          ])
        ]),
        m('tbody', { style: 'cursor: pointer' }, [
          this.filteredPoints_.map((point, idx) => {
            if (this.selectedPoint_ === point.uuid) {
              return m('tr', [
                m(`td#selected_card_${point.uuid}`, {
                  colspan: 9,
                  oncreate: () => { document.getElementById(`selected_card_${point.uuid}`).scrollIntoView({ behavior: 'smooth', block: 'start' }) }
                }, m(point.VIEW_CLASS, {
                  access_point: point,
                  readers: this.readers_,
                  buttons: this.buttons_,
                  locks: this.locks_,
                  open_sensors: this.openSensors_,
                  ext_params: this.apExtParams_,
                  save_callback: () => { m.redraw() },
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
              m('td', point.building),
              m('td', point.floor),
              point.type === 'single' ?
                m('td.text-center', { colspan: 3 }, point.terra.split(':', 1)[0]) :
                [
                  m('td', point.side_a_terra.split(':', 1)[0]),
                  m('td.text-center', apb),
                  m('td', point.side_b_terra.split(':', 1)[0])
                ],
            ])
          }), // map

          // New access point
          m('tr', {
            onclick: () => { this.selectedPoint_ = this.newPoint_.uuid; event.stopPropagation() }
          }, [
            this.selectedPoint_ === this.newPoint_.uuid ?
              m('td#new_point_card', {
                colspan: 9,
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
              m('th.text-center', { scope: 'row', colspan: 9 }, 'Создать новую')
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
        this.tableView_ ?
          m('button.btn.btn-outline-dark.mr-3', { onclick: () => { this.tableView_ = false; sessionStorage.setItem('access_point_list_table_view', this.tableView_.toString()) } }, m('i.fa.fa-table')):
          m('button.btn.btn-outline-dark.mr-3', { onclick: () => { this.tableView_ = true; sessionStorage.setItem('access_point_list_table_view', this.tableView_.toString()) } }, m('i.fa.fa-bars')),

        // Filters
        m('.form-inline', [
          m('.input-group.my-2.mr-2', [
            m('.input-group-prepend', m('.input-group-text', m('i.fa.fa-search'))),
            m('input.form-control', {
              type: 'search',
              placeholder: 'Поиск по имени',
              oninput: m.withAttr('value', value => { this.filter_ = value; this.filterPoints() })
            })
          ]),

          // Building select
          m('select.custom-select.mr-2', {
            value: this.filterBuilding_ === null ? '__$all_buildings$__' : this.filterBuilding_,
            oninput: m.withAttr('value', value => {
              if (value === '__$all_buildings$__') { this.filterBuilding_ = null }
              else { this.filterBuilding_ = value }
              this.filterPoints()
            })
          }, [
            m('option', { value: '__$all_buildings$__', selected: this.filterBuilding_ === null }, 'все здания'),
            this.buildings_.map(building => m('option', { value: building, selected: building === this.filterFloor_ }, `${building}`))
          ]),

          // Floor select
          m('select.custom-select', {
            value: this.filterFloor_ === null ? '' : this.filterFloor_,
            oninput: m.withAttr('value', value => {
              if (value === '') { this.filterFloor_ = null }
              else { this.filterFloor_ = parseInt(value, 10) }
              this.filterPoints()
            })
          }, [
            m('option', { value: '', selected: this.filterFloor_ === null }, 'все этажи'),
            this.floors_.map(floor => m('option', { value: floor, selected: floor === this.filterFloor_ }, `${floor} этаж`))
          ])

        ]), // form-inline
      ]), // nav
      m('.row#points_list')
    ])
  }
}
