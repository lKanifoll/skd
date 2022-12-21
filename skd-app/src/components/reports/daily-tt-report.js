import m from 'mithril'
import {
  DateTime,
  Duration,
  FixedOffsetZone,
  LocalZone
} from 'luxon'
import DateTimeInput from '../date-time/date-time-input'
import SelectInput from '../common/controls/select-input'
import StaffPropertyModel from '../../models/staff-property'
import DirectoryModel from '../../models/directory'
import AccessEventModel from '../../models/access-event'
import StaffModel from '../../models/staff'
import Status from '../status'
import DurationInput from '../date-time/duration-input'

export default class DailyTtReport {
  constructor() {
    this.dt_ = DateTime.local()
    this.startDt_ = DateTime.local().set({ hour: 9, minute: 0 })
    this.endDt_ = DateTime.local().set({ hour: 18, minute: 0 })
    this.dayDuration_ = Duration.fromObject({ hours: 9 })
    this.loading_ = false
    this.staffMap_ = {}
    this.apb_ = []
    this.status_ = new Status()
    this.filtered_ = []
    this.nameFilter_ = ''
    this.allEvents_ = true

    this.props_ = []
    this.addProps_name_ = undefined
    this.addProps_displayName_ = undefined
    this.dirs_ = []
    this.groupBy_ = null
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
      if (err.status === 401) { m.route.set('/login', { redirect: '/reports/daily_tt_report' }); return }
      this.status_.error = `Ошибка во время составления отчёта: ${err.message}`
    }

    this.onApplyFilter(this.nameFilter_)
    this.groupingByProp(this.groupBy_)
    this.loading_ = false
    m.redraw()
  }

  handleEvent(event) {
    if (!event.user_uuid || (!this.allEvents_ && event.event_type !== 'EXECUTED')) { return }

    const dt = DateTime.fromMillis(event.timestamp, { zone: event.tz_offset ? FixedOffsetZone.instance(event.tz_offset) : LocalZone.instance })
    let info = this.staffMap_[event.user_uuid]
    if (!info) { info = {}; this.staffMap_[event.user_uuid] = info }

    if (!info.first) { info.first = dt }
    if (!info.last) { info.last = dt } else if (info.first > dt) { info.first = dt }
  }

  oninit() {
    StaffPropertyModel.loadAll()
      .then(props => {
        this.props_ = props.filter(prop => prop.default !== true)
        return DirectoryModel.loadAll()
      })
      .then(dirs => {
        this.dirs_ = dirs.sort()
      })
      .catch(() => {})
  }

  oncreate() {
    m.mount(document.getElementById('daily_apb_status'), this.status_)
  }

  onupdate() {
    if (this.props_.selectedProps_ !== this.addProps_name_) {
      const selectedProp = this.props_.find(prop => prop.name === this.props_.selectedProps_)
      this.addProps_name_ = selectedProp ? selectedProp.name : undefined
      this.addProps_displayName_ = selectedProp ? selectedProp.display_name : undefined
      m.redraw()
    }
  }

  onApplyFilter(value = '') {
    this.nameFilter_ = value.toLocaleLowerCase()
    if (!value) {
      this.filtered_ = this.apb_
      return
    }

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

  groupingByProp(prop) {
    if (prop) {
      const groupsArr = this.filtered_.reduce((groups, item) => {
        const group = (groups[item.employee.data_[prop]] || [])
        group.push(item)
        groups[item.employee.data_[prop]] = group
        return groups
      }, {})

      const staffArrayGrouped_ = Object.values(groupsArr)
      this.filtered_ = []
      staffArrayGrouped_.map(item => item.map(elem => this.filtered_.push(elem)))
    }
  }

  view() {
    return m('daily_tt_report', [
      m('#daily_apb_status'),
      m('nav.navbar.navbar-expand-lg.navbar-light.bg-light', [
        m('form.w-100.px-2.pb-1', { onsubmit: event => { event.preventDefault(); this.onCreateReport() } }, [
          m('.form-row',
            // Date
            m('.col-xl-4',
              m('.input-group.mb-1', [
                m('.input-group-prepend', m('span.input-group-text', 'За')),
                m(DateTimeInput, { mode: 'date', date_time: this.dt_, on_change: dt => this.onDateSelected(dt) })
              ])),
            // Events
            m('.col-xl-4',
              m('.input-group.mb-1', [
                m('select.custom-select', {
                  value: this.allEvents_,
                  onchange: m.withAttr('value', value => { this.allEvents_ = (value === 'true') })
                }, [
                  m('option', { value: 'true', selected: this.allEvents_ }, 'Учитывать все события'),
                  m('option', { value: 'false', selected: !this.allEvents_ }, 'Учитывать только совершённые проходы')
                ])
              ])),
            m('.col-xl-auto',
              m('button.btn.btn-outline-danger', {
                type: 'submit',
                disabled: this.loading_
              }, this.loading_ ? m('.spinner-grow.spinner-grow-sm') : 'Сформировать отчёт')))
        ]), // form
      ]), // nav

      m('nav.navbar.navbar-expand-lg.navbar-light.bg-light.mb-4', [
        m('form.w-100.px-2.pb-1', { onsubmit: event => { event.preventDefault(); this.onUpdateParams() } }, [
          m('.form-row', [
            // Name filter
            m('.col-xl-4',
              m('.input-group.mb-1', [
                m('.input-group-prepend', m('span.input-group-text', 'Фильтр по имени')),
                m('input.form-control', {
                  type: 'search',
                  value: this.nameFilter_,
                  disabled: this.loading_,
                  oninput: m.withAttr('value', value => this.onApplyFilter(value))
                })
              ])),
            // sub filter
            m('.col-xl-4', [
              m(SelectInput, {
                name: 'Доп. поле',
                model: this.props_,
                model_prop: 'selectedProps_',
                options: [{ value: null, name: 'Без доп. поля' }].concat(
                  this.props_.map(prop_item => ({
                    value: prop_item.name,
                    name: prop_item.display_name
                  }))
                ),
              }),
            ]),
            m('.col-md-4', [
              m('.input-group.with-prepend', [
                m('.input-group-prepend', m('.input-group-text', 'Группировать по')),
                m('select.custom-select', {
                  value: this.groupBy_,
                  onchange: m.withAttr('value', value => {
                    this.groupBy_ = value
                    this.groupingByProp(this.groupBy_)
                  })
                },
                [{ name: null, display_name: 'Без группировки' }].concat(this.props_).map(item => m('option', { key: item.name, value: item.name, selected: item.name === this.groupBy_ }, item.display_name)))
              ])
            ]),
            // Work day specs
            m('.col-md-3',
              m('.input-group.with-prepend.mb-1', [
                m('.input-group-prepend', m('span.input-group-text', 'Начало')),
                m(DateTimeInput, { mode: 'time', date_time: this.startDt_, on_change: dt => { this.startDt_ = dt } })
              ])),
            m('.col-md-3',
              m('.input-group.with-prepend.mb-1', [
                m('.input-group-prepend', m('span.input-group-text', 'Окончание')),
                m(DateTimeInput, { mode: 'time', date_time: this.endDt_, on_change: dt => { this.endDt_ = dt } })
              ])),
            // Day length
            m('.col-md-3',
              m('.input-group.with-prepend.mb-1', [
                m('.input-group-prepend', m('span.input-group-text', 'Рабочий день')),
                m(DurationInput, { duration: this.dayDuration_, on_change: duration => { this.dayDuration_ = duration } }),
              ])),
            m('.col-md-3', m('button.btn.btn-outline-dark.mb-1', { type: 'submit' }, 'Применить'))
          ]),
        ]) // form
      ]),

      // Report table
      m('.table-responsive-lg', m('table.table.table-sm.table-hover', [
        this.addProps_name_
          ? m('thead', m('tr', ['#', 'ФИО', this.addProps_displayName_, 'Приход', 'Опоздание', 'Уход', 'Уход раньше', 'Отработано', 'Пропущено'].map(item => m('th', item))))
          : m('thead', m('tr', ['#', 'ФИО', 'Приход', 'Опоздание', 'Уход', 'Уход раньше', 'Отработано', 'Пропущено'].map(item => m('th', item)))),
        m('tbody', [
          this.filtered_.map((info, idx) => m('tr', { key: info.employee.uuid }, [
            m('td', m('strong', idx + 1)),
            m('td', m('a', { href: info.employee.href, oncreate: m.route.link }, info.employee.full_name)),
            this.addProps_name_ ? m('td', info.employee.data_[this.addProps_name_]) : null,
            m('td', { class: info.start_violation ? 'table-danger' : '' }, info.first.toFormat('HH:mm')),
            m('td.text-danger', info.start_violation ? info.start_violation.toFormat('h:mm') : ''),
            m('td', { class: info.end_violation ? 'table-danger' : '' }, info.last.toFormat('HH:mm')),
            m('td.text-danger', info.end_violation ? info.end_violation.toFormat('h:mm') : ''),
            m('td', { class: info.length_violation ? 'table-danger' : '' }, info.duration.toFormat('h:mm')),
            m('td.text-danger', info.length_violation ? info.length_violation.toFormat('h:mm') : '')
          ]))
        ])
      ]))
    ]) // daily_tt_report
  }
}
