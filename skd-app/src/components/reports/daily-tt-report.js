'use strict'
import m from 'mithril'
import { DateTime, Duration, FixedOffsetZone, LocalZone } from 'luxon'
import DateTimeInput from '../journal/date-time-input'
import AccessEventModel from '../../models/access-event'
import StaffModel from '../../models/staff'
import Status from '../status'

export default class DailyTtReport {
  constructor() {
    this.dt_ = DateTime.local()
    this.startDt_ = DateTime.local().set({ hour: 9, minute: 0 })
    this.endDt_ = DateTime.local().set({ hour: 18, minute: 0 })
    this.dayDuration_ = Duration.fromObject({ hours: 9 })
    this.dayLength_ = this.dayDuration_.toFormat('h:mm')
    this.loading_ = false
    this.staffMap_ = {}
    this.apb_ = []
    this.status_ = new Status()
    this.filtered_ = []
    this.nameFilter_ = ''
    this.allEvents_ = true
  }

  async onCreateReport() {
    this.loading_ = true
    this.staffMap_ = {}
    this.apb_ = []

    try {
      const from = this.dt_.startOf('day').toJSDate()
      const to = this.dt_.endOf('day').toJSDate()
      let cursor

      do {
        const res = await AccessEventModel.find(from, to, cursor)
        cursor = res.cursor
        res.events.forEach(event => this.handleEvent(event))
      } while (cursor)

      for (const uuid in this.staffMap_) {
        try {
          const info = this.staffMap_[uuid]
          info.employee = await StaffModel.load(uuid)
          this.apb_.push(info)
        } catch (err) {
          // TODO: Handle error
        }
      }

      // Sort by name
      this.apb_.sort((a, b) => {
        if (a.employee.full_name < b.employee.full_name) { return -1 }
        if (a.employee.full_name > b.employee.full_name) { return 1 }
        return 0
      })

      // Calculate interval
      this.apb_.forEach(info => {
        info.duration = info.last.diff(info.first)
        this.calculateViolations(info)
      })
    } catch (err) {
      if (err.status === 401) { return m.route.set('/login', { redirect: '/reports/daily_tt_report' }) }
      this.status_.error = `Ошибка во время состовления отчёта: ${err.message}`
    }

    this.onApplyFilter(this.nameFilter_)
    this.loading_ = false
    m.redraw()
  }

  handleEvent(event) {
    if (!event.user_uuid || (!this.allEvents_ && event.event_type !== 'EXECUTED')) { return }

    const dt = DateTime.fromMillis(event.timestamp, { zone: event.tz_offset ? FixedOffsetZone.instance(event.tz_offset) : LocalZone.instance })
    let info = this.staffMap_[event.user_uuid]
    if (!info) { info = {}; this.staffMap_[event.user_uuid] = info }

    if (!info.first) { info.first = dt }
    if (!info.last) { info.last = dt }
    else if (info.first > dt) { info.first = dt }
  }

  oncreate() {
    m.mount(document.getElementById('daily_apb_status'), this.status_)
  }

  onApplyFilter(value = '') {
    this.nameFilter_ = value.toLocaleLowerCase()
    if (!value) { return this.filtered_ = this.apb_ }

    this.filtered_ = this.apb_.filter(info => info.employee.full_name.toLocaleLowerCase().indexOf(this.nameFilter_) !== -1)
  }

  onDateSelected(dt) {
    this.dt_ = dt
    this.startDt_ = this.startDt_.set({ day: dt.day, month: dt.month, year: dt.year })
    this.endDt_ = this.endDt_.set({ day: dt.day, month: dt.month, year: dt.year })
  }

  onUpdateParams() {
    // Recalculate
    this.apb_.forEach(info => this.calculateViolations(info))
  }

  calculateViolations(info) {
    info.start_violation = info.first > this.startDt_ ? info.first.diff(this.startDt_) : null
    info.end_violation = info.last < this.endDt_ ? this.endDt_.diff(info.last) : null
    const length = info.last.diff(info.first)
    info.length_violation = this.dayDuration_ > length ? this.dayDuration_.minus(length) : null
  }

  onDayLengthChanged(event) {
    this.dayLength_ = event.target.value
    const dt = DateTime.fromFormat(this.dayLength_, 'h:mm')
    if (dt.isValid) {
      this.dayDuration_ = Duration.fromObject({ hours: dt.hour, minutes: dt.minute })
      event.target.classList.remove('is-invalid')
    } else {
      event.target.classList.add('is-invalid')
    }
  }

  view() {
    return m('daily_tt_report', [
      m('#daily_apb_status'),
      m('nav.navbar.navbar-expand-lg.navbar-ligth.bg-light', [
        m('form.form-inline.px-2.pt-2', { onsubmit: event => { event.preventDefault(); this.onCreateReport() } }, [

          // Date
          m('.input-group.mr-2', [
            m('.input-group-prepend', m('span.input-group-text', 'За')),
            m(DateTimeInput, { mode: 'date', date_time: this.dt_, on_change: dt => this.onDateSelected(dt) })
          ]),

          // Events
          m('.input-group.mr-2', [
            m('select.custom-select', {
              value: this.allEvents_,
              onchange: m.withAttr('value', value => this.allEvents_ = value === 'true')
            }, [
              m('option', { value: 'true', selected: this.allEvents_ }, 'Учитывать все события'),
              m('option', { value: 'false', selected: !this.allEvents_ }, 'Учитывать только совершённые проходы')
            ])
          ]),

          m('button.btn.btn-outline-danger', {
            type: 'submit',
            disabled: this.loading_
          }, this.loading_ ? m('.spinner-grow.spinner-grow-sm') : 'Сформировать отчёт')
        ]), // form
      ]), // nav

      m('nav.navbar.navbar-expand-lg.navbar-light.bg-light.mb-4', [
        m('form.form-inline.px-2.pb-1', { onsubmit: event => { event.preventDefault(); this.onUpdateParams() } }, [

          // Name filter
          m('.input-group.mr-2.mb-1', [
            m('.input-group-prepend', m('span.input-group-text', 'Фильтр по имени')),
            m('input.form-control', {
              type: 'search',
              value: this.nameFilter_,
              disabled: this.loading_,
              oninput: m.withAttr('value', value => this.onApplyFilter(value))
            })
          ]),

          // Work day specs
          m('.input-group.mr-2.mb-1', [
            m('.input-group-prepend', m('span.input-group-text', 'Начало')),
              m('', { style: 'width: 70px' }, m(DateTimeInput, { mode: 'time', date_time: this.startDt_, on_change: dt => { this.startDt_ = dt } }))
          ]),
          m('.input-group.mr-2.mb-1', [
            m('.input-group-prepend', m('span.input-group-text', 'Окончание')),
            m('', { style: 'width: 70px' }, m(DateTimeInput, { mode: 'time', date_time: this.endDt_, on_change: dt => this.endDt_ = dt }))
          ]),

          // Day length
          m('.input-group.mr-2.mb-1', [
            m('.input-group-prepend', m('span.input-group-text', 'Рабочий день')),
            m('input.form-control', {
              type: 'text',
              value: this.dayLength_,
              style: { width: '100px' },
              oninput: event => this.onDayLengthChanged(event)
            })
          ]),

          m('button.btn.btn-outline-dark.mb-1', { type: 'submit' }, 'Применить')
        ]) // form
      ]),

      // Report table
      m('table.table.table-sm.table-hover', [
        m('thead', m('tr', ['#', 'ФИО', 'Приход', 'Опоздание', 'Уход', 'Уход раньше', 'Отработано', 'Пропущено'].map(item => m('th', item)))),
        m('tbody', [
          this.filtered_.map((info, idx) => m('tr', { key: info.employee.uuid }, [
            m('td', m('strong', idx + 1)),
            m('td', m('a', { href: info.employee.href, oncreate: m.route.link }, info.employee.full_name)),
            m('td', { class: info.start_violation ? 'table-danger' : '' }, info.first.toFormat('HH:mm')),
            m('td.text-danger', info.start_violation ? info.start_violation.toFormat('h:mm') : ''),
            m('td', { class: info.end_violation ? 'table-danger' : '' }, info.last.toFormat('HH:mm')),
            m('td.text-danger', info.end_violation ? info.end_violation.toFormat('h:mm') : ''),
            m('td', { class: info.length_violation ? 'table-danger' : '' }, info.duration.toFormat('h:mm')),
            m('td.text-danger', info.length_violation ? info.length_violation.toFormat('h:mm') : '')
          ]))
        ])
      ])
    ]) // daily_tt_report
  }
}
