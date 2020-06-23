'use strict'
import m from 'mithril'
import { DateTime } from 'luxon'
import DateTimeInput from '../journal/date-time-input'
import AccessEvent from '../../models/access-event'
import StaffPropertyModel from '../../models/staff-property'
import DirectoryModel from '../../models/directory'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import TtReportConfigModel from '../../models/tt-report-config'
import Status from '../status'
import TimeTracker from './util/time-tracker'

export default class PeriodTtReport {
  constructor() {
    this.from_ = DateTime.local().startOf('day')
    this.to_ = DateTime.local().endOf('day')
    this.eventsCount_ = 0
    this.staff_ = {}
    this.track_ = null
    this.progress_ = 0

    this.props_ = []
    this.dirs_ = []
    this.terras_ = []
    this.configs_ = []
    this.config_ = null

    this.loading_ = false
    this.status_ = new Status()
    this.stop_ = false

  }

  oninit() {
    this.stop_ = false

    const selectedCfg = m.route.param('config')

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
        this.onConfigSelected(selectedCfg)
        // this.configs_.forEach(config => this.updateUnusedTerras(config))
        // this.newConfig_.unused_terras = this.terras_.splice(0)
      })
      .catch(this.onError.bind(this))
  }

  oncreate() {
    m.mount(document.getElementById('period_tt_report_status'), this.status_)
  }

  onremove() {
    this.stop_ = true
  }

  onError(err, dsc) {
    dsc = dsc || 'Ошибка при загрузке данных'
    if (err.status === 401) { return m.route.set('/login', { redirect: '/reports/tt_export' }) }
    this.status_.error = `${dsc}: ${err.message}`
  }

  async onMakeReport() {
    try {
      const tracker = new TimeTracker({ config: this.config_ })
      this.loading_ = true
      this.staff_ = {}
      this.track_ = null

      // Calculate overall events count
      this.eventsCount_ = await AccessEvent.count(this.from_.toJSDate(), this.to_.toJSDate())

      let res = {}
      let processed = 0
      do {
        res = await AccessEvent.find(this.from_.toJSDate(), this.to_.toJSDate(), res.cursor)
        for (const event of res.events) {
          await tracker.handleAccess(event)
        }

        processed += res.events.length
        this.progress_ = Math.round(processed * 100 / this.eventsCount_)

        if (this.stop_) { return }
      } while (res.cursor)

      this.staff_ = tracker.getTracks()
      const id = Object.keys(this.staff_)[0]
      this.track_ = (this.staff_[id] || { track: [] }).track
    } catch (err) {
      this.status_.error = `Ошибка во время формирования отчёта: ${err.message}`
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

  createTrackTable(context) {
    return m('table.table.table-sm.table-hover', [
      m('caption', context.employee.full_name),
      m('thead', [
        m('tr', m('th.text-center', { colspan: 4 }, context.employee.full_name)),
        m('tr', m('th', 'Дата'), m('th', 'Приход'), m('th', 'Уход'), m('th', 'Отработано'))
      ]),
      m('tbody', Object.keys(context.track).map(date => {
        const data = context.track[date]
        return m('tr', [
          m('td', date),
          m('td', data.first.toFormat('HH:mm')),
          m('td', data.last.toFormat('HH:mm')),
          m('td', data.last.diff(data.first).toFormat('h:mm'))
        ])
      }))
    ])
  }

  onConfigSelected(uuid) {
    if (!uuid) { this.config_ = null; return }
    this.config_ = this.configs_.find(config => config.uuid === uuid) || null

    if (!this.config_) { return }

    // Set period
    const now = DateTime.local()
    switch (this.config_.period) {
      case 'day':
        this.from_ = now.startOf('day')
        this.to_ = now.endOf('day')
        break
      case 'prev_day':
        this.from_ = now.minus({ days: 1 }).startOf('day')
        this.to_ = now.minus({ days: 1 }).endOf('day')
        break
      case 'week':
        this.from_ = now.startOf('week')
        this.to_ = now.endOf('day')
        break
      case 'prev_week':
        this.from_ = now.minus({ weeks: 1 }).startOf('week')
        this.to_ = now.minus({ weeks: 1 }).endOf('week')
        break
      case 'month':
        this.from_ = now.startOf('month')
        this.to_ = now.endOf('day')
        break
      case 'prev_month':
        this.from_ = now.minus({ months: 1 }).startOf('month')
        this.to_ = now.minus({ months: 1}).endOf('month')
        break
    }
  }

  view() {
    return m('period_tt_report', [
      m('#period_tt_report_status'),
      m('nav.navbar.navbar-expand-lg.navbar-ligth.bg-light.p-2.mb-4', [
        m('form.form-inline', { onsubmit: e => { e.preventDefault(); this.onMakeReport() } }, [
          // Configs select
          m('.input-group.mr-2', [
            m('select.custom-select', {
              value: this.config_ ? this.config_.uuid : '',
              disabled: this.loading_,
              onchange: m.withAttr('value', value => this.onConfigSelected(value))
            }, [
              m('option', { value: '', selected: this.config_ === null }, 'Выберите конфигурацию отчёта'),
              this.configs_.map(config => m('option', { value: config.uuid, selected: this.config_ && this.config_.uuid === config.uuid }, config.name))
            ])
          ]),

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

          m('button.btn.btn-outline-dark.mr-4', { type: 'submit', disabled: this.loading_ || !this.config_ }, 'Сформировать' ),
        ]) // form
      ]), // nav

      this.progress_ && this.progress_ < 100 ?
        m('.progress.mb-4', [
          m('.progress-bar.progress-bar-striped', { role: 'progressbar', style: `width: ${this.progress_}%` }, `${this.progress_}%`)
        ]) : null,

      m('.mb-4', this.createStaffStats()),

      Object.keys(this.staff_).map(uuid => m('.mb-4', this.createTrackTable(this.staff_[uuid])))
    ])
  }
}
