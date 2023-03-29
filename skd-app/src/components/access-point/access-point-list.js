import m from 'mithril'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import ApExtParams from '../../models/access-point/access-points-ext-params'
import DeviceModel from '../../models/device'
import Status from '../status'
import AuthService from '../../services/auth'
import Util from '../../utils/util'
import AbstractAccessPoint from './abstract-access-point'
import SingleAccessPoint from './single-access-point'
import DoubleAccessPoint from './double-access-point'
import TurnstileAccessPoint from './turnstile-access-point'
import MantrapAccessPoint from './mantrap-access-point'
import TurnstileWithCardBoxAccessPoint from './turnstile-with-card-box-access-point'
import BarrierAccessPoint from './barrier-access-point'
import LiftAccessPoint from './lift-access-point'
import LicensePlateRecognitionModel from '../../models/license-plate-recognition'
import sse from '../../services/sse-listener'

const PAGE_SIZE = 11

function sortNumber(a, b) {
  a = Number.parseInt(a, 10)
  b = Number.parseInt(b, 10)
  if (a < b) { return -1 }
  if (a > b) { return 1 }
  return 0
}

function getViewClass(point) {
  switch (point.type) {
    case 'single': return SingleAccessPoint
    case 'double': return DoubleAccessPoint
    case 'turnstile': return TurnstileAccessPoint
    case 'mantrap': return MantrapAccessPoint
    case 'turnstile_with_card_box': return TurnstileWithCardBoxAccessPoint
    case 'barrier': return BarrierAccessPoint
    case 'lift': return LiftAccessPoint
    default: return AbstractAccessPoint
  }
}

export default class AccessPointList {
  constructor() {
    this.points_ = []
    this.zonesDir_ = []
    this.buildingsDir_ = []
    this.readers_ = []
    this.inputs_ = []
    this.locks_ = []
    this.apExtParams_ = new ApExtParams()
    this.extParamsTitle_ = []
    this.floors_ = []
    this.filterFloor_ = null
    this.buildings_ = []
    this.filterBuilding_ = null
    this.license_plate_recognition_devices_ = []

    this.filter_ = ''
    this.filteredPoints_ = []
    this.newPoint_ = AccessPointsFactory.createNew()
    this.page_ = 0

    this.status_ = new Status()
    this.tableView_ = true
    this.selectedPoint_ = ''

    this.sseAlertsJurnal = {}
    this.points_state = {}

    this.onMouseDown_ = event => {
      if (this.selectedPoint_ && (!event.target.closest('[access_points_table]') || event.target.closest('.card-header')) && !event.target.classList.contains('dropdown-item')) {
        this.selectedPoint_ = ''
        m.redraw()
      }
    }
    this.loading_ = false
    this.count_invalid_points = 0
  }

  onAccessPointDelete(point) {
    this.points_ = this.points_.filter(value => value.uuid !== point.uuid)
    this.filteredPoints_ = this.filteredPoints_.filter(value => value.uuid !== point.uuid)
    this.status_.success = `Точка прохода ${point.name} успешно удалена`

    this.loadDevices()
      .then(() => this.countInvalidPoints())
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/access_points' }); return }
        this.status_.error = `Ошибка при загрузке устройств: ${err.message}`
      })

    if (point.type === 'barrier') { this.updateLicensePlateRecognitionDevices() }
  }

  onAccessPointSaved(savedPoint) {
    this.getFloorsAndBuildings()
    this.updateZonesAndBuildingsDirs()
    this.loadDevices()
      .then(() => AccessPointsFactory.loadAllFailurePoints())
      .then(failurePoints => {
        savedPoint.is_valid_device = this.isValidPoint(savedPoint)
        savedPoint.is_failure_point = failurePoints.some(({ uuid }) => savedPoint.uuid === uuid)
        this.countInvalidPoints()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/access_points' }); return }
        this.status_.error = `Ошибка при загрузке устройств: ${err.message}`
      })

    if (savedPoint.type === 'barrier') { this.updateLicensePlateRecognitionDevices() }
  }

  async loadDevices() {
    const devices = await DeviceModel.loadAll()
    this.readers_ = []
    this.inputs_ = []
    this.locks_ = []
    devices.forEach(device => {
      device.subdevices.forEach(subdev => {
        switch (subdev.type) {
          case 'reader': this.readers_.push(subdev); break
          case 'button':
          case 'open_sensor':
          case 'input': this.inputs_.push(subdev); break
          case 'lock': this.locks_.push(subdev); break
          default: break
        }
      })
    })
    m.redraw()

    this.drawPoints()
  }

  oninit() {
    const tv = sessionStorage.getItem('access_point_list_table_view')
    if (tv) { this.tableView_ = tv === 'true' }

    // Load vpn members
    m.request({
      method: 'GET',
      url: '/api/v1/vpn/members',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(res => {
        this.controllers_ = res.vpn_members.map(item => item.serial)
        this.controllers_.sort()
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/access_points' }); return }
        this.status_.error = `Ошибка при загрузке списка контроллеров: ${err.message}`
        m.redraw()
      })
  }

  countInvalidPoints() {
    this.count_invalid_points = this.points_.reduce((count, point) => { if (!point.is_valid_device || point.is_failure_point) { ++count } return count }, 0)
  }

  isValidPoint(point) {
    const checks = [
      { prop: 'lock', array: 'locks_' }, { prop: 'up_lock', array: 'locks_' }, { prop: 'down_lock', array: 'locks_' }, { prop: 'side_a_lock', array: 'locks_' }, { prop: 'side_b_lock', array: 'locks_' }, { prop: 'side_b_card_box_lock', array: 'locks_' },
      { prop: 'reader', array: 'readers_' }, { prop: 'side_a_reader', array: 'readers_' }, { prop: 'side_b_reader', array: 'readers_' }, { prop: 'side_b_card_box_reader', array: 'readers_' },
      { prop: 'remote_button', array: 'inputs_' }, { prop: 'open_sensor', array: 'inputs_' }, { prop: 'side_a_open_senlsor', array: 'inputs_' }, { prop: 'side_b_open_senlsor', array: 'inputs_' }, { prop: 'side_b_card_box_sensor', array: 'inputs_' },
    ]

    return checks.every(check => !point[check.prop] || this[check.array].some(item => item.id === point[check.prop]))
  }

  updateZonesAndBuildingsDirs() {
    this.zonesDir_ = []
    this.buildingsDir_ = []
    this.points_.forEach(point => {
      point.tags.forEach(tag => {
        const [zone, , building] = tag.split(':')
        if (zone && !this.zonesDir_.find(item => item === zone)) { this.zonesDir_.push(zone) }
        if (building && !this.buildingsDir_.find(item => item === building)) { this.buildingsDir_.push(building) }
      })
    })
  }

  updateLicensePlateRecognitionDevices() {
    LicensePlateRecognitionModel.loadAll()
      .then(lprDevices => {
        this.license_plate_recognition_devices_ = lprDevices
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/access_points' }); return }
        this.status_.error = `Ошибка при загрузке устройств распознавания номеров: ${err.message}`
      })
  }

  oncreate() {
    m.mount(document.getElementById('ap_list_status_container'), this.status_)
    document.getElementById('search_by_name_input').focus()

    document.addEventListener('mousedown', this.onMouseDown_)

    this.loading_ = true
    ApExtParams.load()
      .then(params => {
        this.apExtParams_ = params
        return AccessPointsFactory.loadAll()
      })
      .then(points => {
        this.points_ = points

        this.updateZonesAndBuildingsDirs()

        if (!points.length) {
          this.status_.success = 'Нет точек прохода'
        }
        this.getFloorsAndBuildings()
        this.filterPoints()
        return this.loadDevices()
      })
      .then(() => AccessPointsFactory.loadAllFailurePoints())
      .then(failurePoints => {
        this.points_.forEach(point => {
          point.is_valid_device = this.isValidPoint(point)
          point.is_failure_point = failurePoints.some(({ uuid }) => point.uuid === uuid)
        })
        this.countInvalidPoints()
      })
      .then(() => LicensePlateRecognitionModel.loadAll())
      .then(lprDevices => {
        if (lprDevices?.length) { this.license_plate_recognition_devices_ = lprDevices }

        this.loading_ = false
        return ApExtParams.load_sections()
      })
      .then((titles) => {
        this.extParamsTitle_ = titles
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/access_points' }); return }
        this.loading_ = false
        this.status_.error = `Ошибка при загрузке данных: ${err.message}`
        m.redraw()
      })

    this.sseSubscribe()
  }

  onremove() {
    document.removeEventListener('mousedown', this.onMouseDown_)
    this.sseUnsubscribe()
  }

  sseSubscribe() {
    sse.subscribe('alerts', this.sseAlertsHandler.bind(this))
  }

  sseUnsubscribe() {
    sse.unsubscribe('alerts', this.sseAlertsHandler.bind(this))
  }

  sseAlertsHandler(event) {
    event = JSON.parse(event)
    if (this.sseAlertsJurnal[event.uuid]) return
    this.addToJurnalAlertEvent(event.uuid) // Что бы избежать срабатывания одного события дважды
    if (event.type === 'ALERT') this.setAlertState(event.access_point_uuid)
    if (event.type === 'INFO') this.removeAlertState(event.access_point_uuid)
  }

  addToJurnalAlertEvent(uuid) {
    this.sseAlertsJurnal[uuid] = true
  }

  getFloorsAndBuildings() {
    this.floors_ = []
    this.buildings_ = []
    this.points_.forEach(point => {
      if (point.floor && this.floors_.find(floor => floor === point.floor) === undefined) {
        this.floors_.push(point.floor)
      }
      if (this.buildings_.find(building => building === point.building) === undefined) {
        this.buildings_.push(point.building)
      }
    })
    this.floors_.sort(sortNumber)
    this.buildings_.sort()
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

    this.getFloorsAndBuildings()
    this.updateZonesAndBuildingsDirs()

    if (this.newPoint_.type === 'barrier') { this.updateLicensePlateRecognitionDevices() }

    this.newPoint_ = AccessPointsFactory.createNew()
    if (this.tableView_) { this.selectedPoint_ = this.newPoint_.uuid }
    this.loadDevices()
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/access_points' }); return }
        this.status_.error = `Ошибка при загрузке устройств: ${err.message}`
      })
  }

  componentWarning() {
    return m('i', { class: 'access-point-list__fa-exclamation-triangle fas fa-exclamation-triangle text-danger' })
  }

  createPointsTable() {
    return [
      m('table.table.table-bordered.shadow', { access_points_table: true }, [
        m('thead', [
          m('tr', [
            m('th', '#'),
            m('th', 'Имя'),
            m('th', 'Тип'),
            m('th', 'Уровень привилегий'),
            m('th', 'Здание'),
            m('th', 'Этаж'),
            m('th', 'Территория А'),
            m('th', 'ЗК'),
            m('th', 'Территория В')
          ])
        ]),
        m('tbody', { style: 'cursor: pointer' }, [
          this.filteredPoints_.map((point, idx) => {
            if (this.selectedPoint_ === point.uuid) {
              return m('tr', { key: point.uuid, class: point.table_class }, [
                m(`td#selected_card_${point.uuid}.scale-in`, {
                  colspan: 9,
                  oncreate: () => { document.getElementById(`selected_card_${point.uuid}`).scrollIntoView({ behavior: 'smooth', block: 'start' }) },
                }, m('div', m(getViewClass(point), {
                  access_point: point,
                  readers: this.readers_,
                  inputs: this.inputs_,
                  locks: this.locks_,
                  zones_dir: this.zonesDir_,
                  buildings_dir: this.buildingsDir_,
                  ext_params: this.apExtParams_,
                  ext_params_title: this.extParamsTitle_,
                  controllers: this.controllers_,
                  license_plate_recognition_devices: this.license_plate_recognition_devices_,
                  on_clone_callback: newPoint => { this.newPoint_ = newPoint; this.selectedPoint_ = newPoint.uuid; m.redraw() },
                  on_save_callback: () => { this.onAccessPointSaved(point) },
                  on_delete_callback: oldPoint => this.onAccessPointDelete(oldPoint),
                })))
              ])
            }
            let apb = ''
            if (point.type !== 'single') {
              if (point.side_a_apb && point.side_b_apb) { apb = '<->' } else if (point.side_a_apb) { apb = '->' } else if (point.side_b_apb) { apb = '<-' }
            }

            return m('tr', {
              key: point.uuid,
              onclick: event => {
                this.selectedPoint_ = point.uuid
                event.stopPropagation()
              },
              class: point.table_class
            }, [
              m('th', idx + 1),
              m('td.access-point-list__point-name', { class: this.points_state[point.uuid] ? 'access-point-list__add-warning' : '', 'data-access-point-uuid-icon': point.uuid }, [
                this.componentWarning(),
                this.count_invalid_points > 0 ? m('span.status-label', !point.is_valid_device || point.is_failure_point ? m('i.fas.fa-exclamation-triangle.text-danger', {
                  'data-toggle': 'tooltip',
                  'data-placement': 'top',
                  title: point.is_failure_point ? 'Назначенное устройство находится не на связи'
                    : 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!'
                }) : null) : null,
                point.name
              ]),
              m('td', point.human_type),
              m('td', point.privilege),
              m('td', point.building),
              m('td', point.floor),
              point.type === 'single' || point.type === 'lift'
                ? m('td.text-center', { colspan: 3 }, point.terra.split(':', 1)[0])
                : [
                  m('td', point.side_a_terra.split(':', 1)[0]),
                  m('td.text-center', m('nobr', apb)),
                  m('td', point.side_b_terra.split(':', 1)[0])
                ],
            ])
          }), // map

          // New access point
          m('tr', [
            this.selectedPoint_ === this.newPoint_.uuid
              ? m('td#new_point_card', {
                colspan: 9,
                oncreate: () => { document.getElementById('new_point_card').scrollIntoView({ behavior: 'smooth', block: 'start' }) },
              }, m(getViewClass(this.newPoint_), {
                on_type_changed: type => { this.newPoint_ = AccessPointsFactory.createNew(type); this.selectedPoint_ = this.newPoint_.uuid },
                on_created_cb: () => { this.onAccessPointCreated(); m.redraw() },
                access_point: this.newPoint_,
                readers: this.readers_,
                inputs: this.inputs_,
                locks: this.locks_,
                zones_dir: this.zonesDir_,
                buildings_dir: this.buildingsDir_,
                ext_params: this.apExtParams_,
                ext_params_title: this.extParamsTitle_,
                controllers: this.controllers_,
                license_plate_recognition_devices: this.license_plate_recognition_devices_
              }))
              : m('th.text-center.access-point-list__th-create_new_point', { colspan: 12 }, m('#create_new_point.h-100.w-100', {
                onclick: (event) => {
                  this.selectedPoint_ = this.newPoint_.uuid
                  event.stopPropagation()
                }
              }, 'Создать новую'))
          ])
        ]) // tbody
      ]) // table
    ]
  }

  createPointsCards() {
    const pages = []
    for (let i = 0; i < Math.ceil(this.filteredPoints_.length / PAGE_SIZE); ++i) {
      pages.push(i)
    }

    return [
      m('.row', [
        this.filteredPoints_.map((point, idx) => {
          if (idx < this.page_ * PAGE_SIZE || idx >= (this.page_ + 1) * PAGE_SIZE) { return null }
          return m('.mb-4.col-lg-6', { key: point.uuid }, [
            m(getViewClass(point), {
              access_point: point,
              readers: this.readers_,
              inputs: this.inputs_,
              locks: this.locks_,
              zones_dir: this.zonesDir_,
              buildings_dir: this.buildingsDir_,
              ext_params: this.apExtParams_,
              controllers: this.controllers_,
              license_plate_recognition_devices: this.license_plate_recognition_devices_,
              on_clone_callback: newPoint => {
                const uuid = this.newPoint_.uuid
                this.newPoint_ = newPoint
                this.selectedPoint_ = newPoint.uuid
                document.getElementById(`${uuid}_card`).scrollIntoView({ behavior: 'smooth', block: 'start' })
              },
              on_delete_callback: oldPoint => this.onAccessPointDelete(oldPoint),
              on_save_callback: () => this.onAccessPointSaved(point)
            })
          ])
        }),
        m('.mb-4.col-lg-6', m(getViewClass(this.newPoint_), {
          on_type_changed: type => { this.newPoint_ = AccessPointsFactory.createNew(type) },
          on_created_cb: () => { this.onAccessPointCreated() },
          access_point: this.newPoint_,
          readers: this.readers_,
          inputs: this.inputs_,
          locks: this.locks_,
          zones_dir: this.zonesDir_,
          buildings_dir: this.buildingsDir_,
          ext_params: this.apExtParams_,
          controllers: this.controllers_,
          license_plate_recognition_devices: this.license_plate_recognition_devices_
        })),
      ]),

      // Pagination
      m('.row', [
        m('nav.flex-grow-1', m('ul.pagination.justify-content-center', [
          m('li.page-item', { class: this.page_ <= 0 ? 'disabled' : '' }, m('a.page-link', {
            href: '#',
            onclick: e => { e.preventDefault(); if (this.page_ > 0) { --this.page_; this.drawPoints() } }
          }, m('i.fa.fa-angle-left'))),
          pages.map(page => m('li.page-item', { class: this.page_ === page ? 'active' : '' }, m('a.page-link', {
            href: '#',
            onclick: e => {
              e.preventDefault(); this.page_ = page; this.drawPoints()
            }
          }, page + 1))),
          m('li.page-item', { class: this.page_ >= pages.length - 1 ? 'disabled' : '' }, m('a.page-link', {
            href: '#',
            onclick: e => { e.preventDefault(); if (this.page_ < pages.length - 1) { ++this.page_; this.drawPoints() } }
          }, m('i.fa.fa-angle-right'))),
        ]))
      ])
    ]
  }

  drawPoints() {
    const element = document.getElementById('points_list')
    if (!element) { return }
    m.mount(element, {
      view: () => (this.tableView_ ? this.createPointsTable() : this.createPointsCards())
    })
    this.checkAccessPointsByAlertState()
  }

  checkAccessPointsByAlertState() {
    this.points_.forEach(access_point => {
      access_point = access_point?.data_
      if (access_point?.alert_state) this.setAlertState(access_point.uuid)
    })
  }

  setAlertState(access_point_uuid) {
    this.points_state[access_point_uuid] = true
    const element = document.querySelector(`[data-access-point-uuid-icon="${access_point_uuid}"]`)
    if (element) element.classList.add('access-point-list__add-warning')
  }

  removeAlertState(access_point_uuid) {
    this.points_state[access_point_uuid] = false
    const element = document.querySelector(`[data-access-point-uuid-icon="${access_point_uuid}"]`)
    if (element) element.classList.remove('access-point-list__add-warning')
  }

  view() {
    return m('', [
      m('#ap_list_status_container'),
      m('nav.navbar.navbar-light.bg-light.navbar-expand-lg.mb-4.shadow', [
        this.tableView_
          ? m('button.btn.btn-outline-dark.mr-3', { onclick: () => { this.tableView_ = false; sessionStorage.setItem('access_point_list_table_view', this.tableView_.toString()) }, title: 'Перейти в режим просмотра карточек' }, m('i.fa.fa-table'))
          : m('button.btn.btn-outline-dark.mr-3', { onclick: () => { this.tableView_ = true; sessionStorage.setItem('access_point_list_table_view', this.tableView_.toString()) }, title: 'Перейти в табличный режим' }, m('i.fas.fa-th-list')),

        // Filters
        m('.form-inline', [
          // Name search
          m('.input-group.my-2.mr-2', [
            m('.input-group-prepend', m('.input-group-text', m('i.fa.fa-search'))),
            m('input.form-control#search_by_name_input', {
              type: 'search',
              placeholder: 'Поиск по имени',
              oninput: m.withAttr('value', value => { this.filter_ = value; this.filterPoints() })
            })
          ]),

          // Building select
          m('select.custom-select.mr-2.my-2', {
            value: this.filterBuilding_ === null ? '__$all_buildings$__' : this.filterBuilding_,
            onchange: m.withAttr('value', value => {
              if (value === '__$all_buildings$__') { this.filterBuilding_ = null } else { this.filterBuilding_ = value }
              this.filterPoints()
            })
          }, [
            m('option', { value: '__$all_buildings$__', selected: this.filterBuilding_ === null }, 'все здания'),
            this.buildings_.map(building => m('option', { value: building, selected: building === this.filterBuilding_ }, `${building}`))
          ]),

          // Floor select
          m('select.custom-select.mr-2.my-2', {
            value: this.filterFloor_ === null ? '__$all_floors$__' : this.filterFloor_,
            onchange: m.withAttr('value', value => {
              if (value === '__$all_floors$__') { this.filterFloor_ = null } else { this.filterFloor_ = value }
              this.filterPoints()
            })
          }, [
            m('option', { value: '__$all_floors$__', selected: this.filterFloor_ === null }, 'все этажи'),
            m('option', { value: '', selected: this.filterFloor_ === '' }, 'без этажа'),
            this.floors_.map(floor => m('option', { value: floor, selected: floor === this.filterFloor_ }, `${floor} этаж`))
          ])

        ]), // form-inline
      ]), // nav

      // Loading spinner
      this.loading_ ? m('.d-flex.justify-content-center.mb-4', m('.spinner-border.spinner-border-lg')) : null,

      m('#points_list')
    ])
  }
}
