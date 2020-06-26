'use strict'
import m from 'mithril'
import { DateTime, Duration } from 'luxon'
import DateTimeInput from '../journal/date-time-input'
import AccessEvent from '../../models/access-event'
import StaffPropertyModel from '../../models/staff-property'
import DirectoryModel from '../../models/directory'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import TtReportConfigModel from '../../models/tt-report-config'
import StaffModel from '../../models/staff'
import Status from '../status'
import TimeTracker from './util/time-tracker'

const MAX_PAGES = 7

export default class PeriodTtReport {
  constructor() {
    this.from_ = DateTime.local().startOf('day')
    this.to_ = DateTime.local().endOf('day')
    this.eventsCount_ = 0
    this.staff_ = {}
    this.staffArray_ = []
    this.progress_ = 0
    this.stage_ = ''

    this.pageSize_ = 10
    this.pages_ = 1
    this.page_ = 1
    this.navPages_ = []

    this.props_ = []
    this.dirs_ = []
    this.terras_ = []
    this.configs_ = []
    this.config_ = null

    this.loading_ = false
    this.status_ = new Status()
    this.stop_ = false

    this.report_ = null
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

  async preloadStaff() {
    const staff = {}

    // Load all staff
    if (!this.config_.staff_filter.length) {
      const count = await StaffModel.count()
      for (let i = 1;; ++i) {
        const page = StaffModel.loadPage(i)
        if (!page.length) { break }
        page.forEach(employee => { staff[employee.uuid] = { employee, track: {} } })
        this.progress_ = Math.ceil(staff.length*100/count)
      }

      return staff
    }

    // Calculate count
    let count = 0
    for (const prop of this.config_.staff_filter) {
      for (const value of prop.prop_values) {
        const ret = await StaffModel.search({ filter: { staff_property_name: prop.prop_name, staff_property_value: value } })
        count += ret.count
      }
    }

    // Load and process staff by filters
    let loaded = 0
    const maps = []
    for (const prop of this.config_.staff_filter) {
      const staffMap = {}
      for (const value of prop.prop_values) {
        loaded = await this.searchStaff({ staff_property_name: prop.prop_name, staff_property_value: value }, staffMap, loaded, count)
      }
      maps.push(staffMap)
    }

    if (!maps.length) { return staff }
    if (maps.length === 1) { return maps[0] }

    // Find intersection
    const base = maps[0]
    for (const uuid in base) {
      let intersection = true
      for (let i = 1; i < maps.length; ++i) {
        intersection = uuid in maps[i]
        if (!intersection) { break }
      }

      if (intersection) { staff[uuid] = base[uuid] }
    }

    return staff
  }

  async searchStaff(filter, staff, loaded, count) {
    let ret = {}
    do {
      ret = await StaffModel.search({ filter, cursor: ret.cursor })
      ret.staff.forEach(employee => { staff[employee.uuid] = { employee, track: {} } })
      loaded += ret.staff.length
      this.progress_ = Math.ceil(loaded*100/count)
    } while(ret.cursor)

    return loaded
  }

  async onMakeReport() {
    try {
      this.report_ = []
      this.status_.clear()
      this.loading_ = true
      this.staffArray_ = []
      this.stage_ = 'Загрузка персонала'
      this.staff_ = await this.preloadStaff()

      if (Object.keys(this.staff_).length === 0) {
        this.status_.warning = 'Нет сотрудников соответствующих критериям отбора!'
        m.redraw()
        return
      }

      const tracker = new TimeTracker({ config: this.config_, staff: this.staff_ })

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

      this.stage_ = 'Рассчёт нарушений'
      await this.calculateViolations()
      this.onNewPageSize()
    } catch (err) {
      this.status_.error = `Ошибка во время формирования отчёта: ${err.message}`
    }

    this.loading_ = false
    m.redraw()
  }

  async calculateViolations() {
    const ids = Object.keys(this.staff_)

    let workStart = DateTime.fromFormat(this.config_.work_start_time, 'HH:mm')
    let workEnd = DateTime.fromFormat(this.config_.work_end_time, 'HH:mm')
    let dayLength = Duration.fromObject({ minutes: this.config_.work_day_length_min })

    // console.log(`Staff: ${ids.length}`)
    for (let i = 0; i < ids.length; ++i) {
      await new Promise(resolve => window.setTimeout(() => {
        for (let j = 0; j < 100 && i < ids.length; ++j, ++i) {
          const ctx = this.staff_[ids[i]]
          for (const date in ctx.track) {
            const data = ctx.track[date]
            workStart = workStart.set({ day: data.first.day, month: data.first.month, year: data.first.year })
            workEnd = workEnd.set({ day: data.last.day, month: data.last.month, year: data.last.year })
            const diff = data.last.diff(data.first)
            data.start_violation = data.first > workStart
            data.end_violation = data.last < workEnd
            data.length_violation = diff < dayLength ? diff : null
            data.have_violations = data.start_violation || data.end_violation || data.length_violation
          }
          this.staffArray_.push(ctx)
        }
        this.progress_ = Math.ceil((i+1)*100/ids.length)
        m.redraw()
        resolve()
      }, 3))

      if (this.stop_) { return }
    }

    this.staff_ = {}
    // console.log(`Staff: ${this.staffArray_.length}`)
  }

  createReport() {
    this.report_ = []
    this.updatePages()

    let cursor = (this.page_ - 1)*this.pageSize_
    if (cursor >= this.staffArray_.length) { return m.redraw() }

    let end = (this.page_)*this.pageSize_
    if (end > this.staffArray_.length) { end = this.staffArray_.length }

    while (cursor < end) {
      const ctx = this.staffArray_[cursor]
      this.report_.push(m('.tt-report-table', [
        m('.staff-col', ctx.employee.full_name),
        m('.calendar-grid', this.createMonths(ctx.track))
      ]))
      ++cursor
    }

    m.redraw()
  }

  onNewPageSize() {
    this.pages_ = Math.floor(this.staffArray_.length/this.pageSize_)
    if (this.staffArray_ % this.pageSize_) { ++this.pages_ }
    this.page_ = 1
    this.createReport()
  }

  createWeek(dt, month, track) {
    const days = []

    for (let i = 0; i < 7; ++i) {
      if (month === dt.month && this.from_ <= dt && dt <= this.to_) {
        const data = track[dt.toFormat('dd.MM.yyyy')]
        let duration = ['0', '00'], first, last
        if (data) {
          duration =  data.last.diff(data.first).toFormat('h:mm').split(':')
          first = data.first.toFormat('HH:mm').split(':')
          last = data.last.toFormat('HH:mm').split(':')
        }

        days.push(m('.day-info', { class: dt.weekday === 7 ? 'sunday' : '' }, [
          m('.day-info-center', [
            m('.span.day-num', { class: data && data.have_violations ? 'text-danger' : '' }, dt.toFormat('dd')),
            m('.span.result-time', { class: data && data.length_violation ? 'text-danger' : '' }, m('span.hh', duration[0]), m('span.mm', duration[1]))
          ]),
          m('.day-info-bottom', [
            first ?
              [m('span', { class: data && data.start_violation ? 'text-danger' : '' }, m('sapn.hh', first[0]), m('span.mm', first[1])),
              m('span', '-'),
              m('span', { class: data && data.end_violation ? 'text-danger' : '' }, m('sapn.hh', last[0]), m('span.mm', last[1]))] :
              [m('span', ''), m('span', m.trust('&nbsp;')), m('span', '')]
          ])
        ]))
      } else {
        days.push(m('.day-info.empty', { id: dt.toFormat('dd.MM.yyy'), class: dt.weekday === 7 ? 'sunday' : '' }))
      }

      dt = dt.plus({ days: 1 })
    }

    return m('.week-block', days)
  }

  createMonth(dt, track) {
    const month = dt.month
    const end = dt.endOf('month')
    const weeks = []

    dt = dt.startOf('week')
    while(dt <= end && dt <= this.to_) {
      weeks.push(this.createWeek(dt, month, track))
      dt = dt.plus({ days: 7 })
    }

    return weeks
  }

  createMonths(track) {
    let cursor = this.from_.startOf('month')
    const end = this.to_.endOf('month')

    const months = []

    while (cursor <= end) {
      months.push(m('.month', [
        m('.month-grid', this.createMonth(cursor, track)),
        m('.statistic-col', cursor.monthLong)
      ]))
      cursor = cursor.plus({ months: 1 })
    }

    return months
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

  updatePages() {
    this.navPages_ = []
    if (this.pages_ <= MAX_PAGES) {
      for (let i = 0; i < this.pages_; ++i) {
        this.navPages_.push(i + 1)
      }
    } else {
      if (this.page_ <= (MAX_PAGES-1)/2) {
        for (let i = 0; i < MAX_PAGES; ++i) {
          this.navPages_.push(i + 1)
        }
      } else if (this.page_ >= this.pages_ - (MAX_PAGES-1)/2) {
        for (let i = 0; i < MAX_PAGES; ++i) {
          this.navPages_.push(i + this.pages_ - MAX_PAGES + 1)
        }
      } else {
        for (let i = 0; i < MAX_PAGES; ++i) {
          this.navPages_.push(i + this.page_ - (MAX_PAGES-1)/2)
        }
      }
    }
  }

  createPagination() {
    // Pagination
    return m('nav', [
      m('div', [
        m('ul.pagination.justify-content-center', [
          m('li.page-item', { class: this.page_ === 1 ? 'disabled' : '' }, m('a.page-link', {
            href: '#',
            disabled: this.page_ === 1,
            onclick: event => { event.preventDefault(); this.page_ = 1; this.createReport() }
          }, m('i.fa.fa-angle-double-left'))),
          m('li.page-item', { class: this.page_ === 1 ? 'disabled' : '' }, m('a.page-link', {
            href: '#',
            disabled: this.page_ === 1,
            onclick: event => { event.preventDefault(); --this.page_; this.createReport() }
          }, m('i.fa.fa-angle-left'))),
          this.navPages_.map((page, idx) => {
            return m('li.page-item', { key: idx, class: this.page_ === page ? 'active' : '' }, m('a.page-link', {
              href: '#',
              onclick: event => { event.preventDefault(); this.page_ = page; this.createReport() }
            }, page))
          }),
          m('li.page-item', { class: this.page_ === this.pages_ ? 'disabled' : '' }, m('a.page-link', {
            href: '#',
            onclick: event => { event.preventDefault(); ++this.page_; this.createReport() }
          }, m('i.fa.fa-angle-right'))),
            m('li.page-item', { class: this.page_ === this.pages_ ? 'disabled' : '' }, m('a.page-link', {
              href: '#',
              onclick: event => { event.preventDefault(); this.page_ = this.pages_;  this.createReport() }
            }, m('i.fa.fa-angle-double-right')))
        ]), //ul
      ])
    ]) // nav
  }

  view() {
    return m('period_tt_report', [
      m('#period_tt_report_status'),
      m('nav.navbar.navbar-expand-lg.navbar-ligth.bg-light.p-3.mb-4', [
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
          m('.input-group.mr-2', [
            m('.input-group-prepend', m('.input-group-text', 'По')),
            m(DateTimeInput, { date_time: this.to_, on_change: dt => this.to_ = dt, mode: 'date' })
          ]),

          m('.input-group.mr-4', [
            m('.input-group-prepend', m('.input-group-text', 'Сотрудников на странице')),
            m('select.custom-select', {
              value: this.pageSize_,
              onchange: m.withAttr('value', value => { this.pageSize_ = +value; this.onNewPageSize() })
            }, [1, 5, 10, 15, 20, 25].map(num => m('option', { key: num, value: num, selected: num == this.pageSize_ }, num)))
          ]),

          m('button.btn.btn-outline-dark', { type: 'submit', disabled: this.loading_ || !this.config_ }, 'Сформировать' )
        ]) // form
      ]), // nav

      this.progress_ && this.progress_ < 100 ?
        m('.progress.mb-4', [
          m('.progress-bar.progress-bar-striped', { role: 'progressbar', style: `width: ${this.progress_}%` }, `${this.progress_}% - ${this.stage_}`)
        ]) : null,

      // Report
      m('.mb-4', this.report_),

      this.createPagination()
    ])
  }
}
