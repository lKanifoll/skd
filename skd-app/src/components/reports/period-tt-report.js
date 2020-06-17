'use strict'
import m from 'mithril'
import { DateTime } from 'luxon'
import DateTimeInput from '../journal/date-time-input'
import AccessEvent from '../../models/access-event'
// import StaffModel from '../../models/staff'
import StaffPropertyModel from '../../models/staff-property'
import DirectoryModel from '../../models/directory'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import TtReportConfigModel from '../../models/tt-report-config'
import TimeTracker from './util/time-tracker'

export default class PeriodTtReport {
  constructor() {
    this.from_ = DateTime.local().startOf('day')
    this.to_ = DateTime.local().endOf('day')
    this.eventsCount_ = 0
    this.staff_ = {}
    this.track_ = null

    this.props_ = []
    this.dirs_ = []
    this.terras_ = []

    this.loading_ = false
  }

  oninit() {
    StaffPropertyModel.loadAll()
      .then(props => {
        this.props_ = props.filter(prop => prop.type === 'directory_entry')
        return DirectoryModel.loadAll()
      })
      .then(dirs => {
        this.dirs_ = dirs
        return AccessPointsFactory.loadAll()
      })
      .then(points => {
        points.forEach(point => point.tags.forEach(tag => {
          if (!this.terras_.find(terra => terra === tag)) { this.terras_.push(tag) }
        }))
        return TtReportConfigModel.loadAll()
      })
      .then(configs => {
        this.configs_ = configs
        // this.configs_.forEach(config => this.updateUnusedTerras(config))
        // this.newConfig_.unused_terras = this.terras_.splice(0)
      })
      .catch(this.onError.bind(this))
  }

  onError(err, dsc) {
    dsc = dsc || 'Ошибка при загрузке данных'
    if (err.status === 401) { return m.route.set('/login', { redirect: '/reports/tt_export' }) }
    // this.status_.error = `${dsc}: ${err.message}`
  }

  async onStartReport() {
    try {
      const tracker = new TimeTracker()
      this.loading_ = true
      this.staff_ = {}
      this.track_ = null

      // Calculate overall events count
      this.eventsCount_ = await AccessEvent.count(this.from_.toJSDate(), this.to_.toJSDate())

      let res = {}
      do {
        res = await AccessEvent.find(this.from_.toJSDate(), this.to_.toJSDate(), res.cursor)
        for (const event of res.events) {
          await tracker.handleAccess(event)
          // if (!event.user_uuid) { continue }
          // const data = this.staff_[event.user_uuid]
          // if (data) {
          //   ++data.count
          // } else {
          //   const employee = await StaffModel.load(event.user_uuid)
          //   this.staff_[event.user_uuid] = { employee: employee, count: 1 }
          // }
        }
      } while (res.cursor)

      this.staff_ = tracker.getTracks()
      const id = Object.keys(this.staff_)[0]
      this.track_ = (this.staff_[id] || { track: [] }).track
    } catch (err) {
      // TODO: Handle error
    }

    this.loading_ = false
    m.redraw()
  }

  createStaffStats() {
    return m('table.table.table-sm.table-hover', [
      m('thead', m('tr', m('th', '#'), m('th', 'ФИО'), m('th', 'Событий'))),
      m('tbody', Object.keys(this.staff_).map((item, idx) => {
        const ctx = this.staff_[item]
        return m('tr', m('td', m('strong', idx + 1)), m('td', ctx.employee.full_name), m('td', ctx.count))
      }))
    ])
  }

  createTrackTable() {
    return m('table.table.table-sm.table-hover', [
      m('thead', m('tr', m('th', 'Дата'), m('th', 'Приход'), m('th', 'Уход'), m('th', 'Отработано'))),
      m('tbody', Object.keys(this.track_).map(date => {
        const data = this.track_[date]
        return m('tr', [
          m('td', date),
          m('td', data.first.toFormat('HH:mm')),
          m('td', data.last.toFormat('HH:mm')),
          m('td', data.last.diff(data.first).toFormat('h:mm'))
        ])
      }))
    ])
  }

  view() {
    return m('period_tt_report', [
      m('nav.navbar.navbar-expand-lg.navbar-ligth.bg-light.p-2.mb-4', [
        m('form.form-inline', { onsubmit: e => { e.preventDefault(); this.onStartReport() } }, [
          // From
          m('.input-group.mr-2', [
            m('.input-group-prepend', m('.input-group-text', 'C')),
            m(DateTimeInput, { date_time: this.from_, on_change: dt => this.from_ = dt, mode: 'date' })
          ]),

          // To
          m('.input-group.mr-4', [
            m('.input-group-prepend', m('.input-group-text', 'По')),
            m(DateTimeInput, { date_time: this.to_, on_change: dt => this.to_ = dt, mode: 'date' })
          ]),

          m('button.btn.btn-outline-dark.mr-4', { type: 'submit', disabled: this.loading_ }, 'Сформировать' ),

          m('label', 'Всего событий за период: ' + this.eventsCount_)
        ]) // form
      ]), // nav

      this.createStaffStats(),
      m('mb-4'),
      this.track_ ? this.createTrackTable() : null
    ])
  }
}
