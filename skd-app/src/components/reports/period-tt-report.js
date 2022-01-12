import m from 'mithril'
import { DateTime, Duration } from 'luxon'
import DateTimeInput from '../date-time/date-time-input'
import SelectInput from '../common/controls/select-input'
import AccessEvent from '../../models/access-event'
import StaffPropertyModel from '../../models/staff-property'
import DirectoryModel from '../../models/directory'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import TtReportConfigModel from '../../models/tt-report-config'
import StaffModel from '../../models/staff'
import Status from '../status'
import ProgressBar from '../progress-bar'
import TimeTracker from './util/time-tracker'
import ReportBuilder from './util/report-builder'
import TextInput from '../common/controls/text-input'
import Localized from '../../models/localiztion'

const MAX_PAGES = 7

export default class PeriodTtReport {
  constructor() {
    this.localized_ = new Localized()
    this.from_ = DateTime.local().startOf('day')
    this.to_ = DateTime.local().endOf('day')
    this.eventsCount_ = 0
    this.staff_ = {}
    this.staffArray_ = []
    this.staffArrayFiltered_ = []
    this.progress_ = 0
    this.stage_ = ''
    this.filterName_ = ''

    this.pageSize_ = 10
    this.pages_ = 1
    this.page_ = 1
    this.navPages_ = []

    this.props_ = []
    this.dirs_ = []
    this.terras_ = []
    this.configs_ = []
    this.config_ = null

    this.selectedProps_ = null

    this.loading_ = false
    this.status_ = new Status()
    this.stop_ = false

    this.reportBuilder_ = null
    this.report_ = null
    this.showSubFilter_ = false

    this.documentSize_ = 0
    this.onResize_ = () => {
      if ((this.documentSize_ < 1200 && document.documentElement.clientWidth > 1200)
          || (this.documentSize_ > 1460 && document.documentElement.clientWidth < 1460)
          || (this.documentSize_ > 1200 && document.documentElement.clientWidth < 1200)
          || (this.documentSize_ < 1460 && document.documentElement.clientWidth > 1460)) {
        this.documentSize_ = document.documentElement.clientWidth
        m.redraw()
      }
    }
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
        this.dirs_ = dirs.sort()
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
    this.documentSize_ = document.documentElement.clientWidth
    window.addEventListener('resize', this.onResize_)
    m.mount(document.getElementById('period_tt_report_status'), this.status_)
  }

  onremove() {
    this.stop_ = true
    document.removeEventListener('resize', this.onResize_)
  }

  onError(err, dsc) {
    dsc = dsc || this.localized_.globalErrorLoadData
    if (err.status === 401) { m.route.set('/login', { redirect: '/reports/tt_export' }); return }
    this.status_.error = `${dsc}: ${err.message}`
  }

  async preloadStaff() {
    const staff = {}

    // Load all staff
    if (!this.config_.staff_filter.length) {
      const count = await StaffModel.count()
      let loaded = 0
      for (let i = 1; ; ++i) {
        const page = await StaffModel.loadPage(i)
        if (!page.length) { break }
        page.forEach(employee => { staff[employee.uuid] = { employee, track: {} } })
        loaded += page.length
        this.progress_ = Math.ceil((loaded * 100) / count)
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
      this.progress_ = Math.ceil((loaded * 100) / count)
    } while (ret.cursor)

    return loaded
  }

  async onMakeReport() {
    try {
      this.report_ = []
      this.status_.clear()
      this.loading_ = true
      this.staffArray_ = []
      this.staffArrayFiltered_ = []
      this.stage_ = this.localized_.reportStageStatusStaffLoad
      this.staff_ = await this.preloadStaff()

      if (Object.keys(this.staff_).length === 0) {
        this.status_.warning = this.localized_.reportStatusWarningNoStaff
        this.loading_ = false
        m.redraw()
        return
      }

      this.stage_ = this.localized_.reportStageStatusProcessingEvents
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
        this.progress_ = Math.round((processed * 100) / this.eventsCount_)

        if (this.stop_) { return }
      } while (res.cursor)

      this.stage_ = this.localized_.reportStageCalc
      await this.calculateViolations()
      this.onNewPageSize()
    } catch (err) {
      this.status_.error = `${this.localized_.reportErrorShaping}: ${err.message}`
    }

    this.loading_ = false
    m.redraw()
  }

  async calculateViolations() {
    const ids = Object.keys(this.staff_)

    const dayLength = Duration.fromObject({ minutes: this.config_.work_day_length_min })
    for (let i = 0; i < ids.length; ++i) {
      await new Promise(resolve => window.setTimeout(() => {
        for (let j = 0; j < 20 && i < ids.length; ++j, ++i) {
          let workStart = DateTime.fromFormat(this.config_.work_start_time, 'HH:mm')
          let workEnd = DateTime.fromFormat(this.config_.work_end_time, 'HH:mm')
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
        --i
        this.progress_ = Math.ceil(((i + 1) * 100) / ids.length)
        m.redraw()
        resolve()
      }, 3))

      if (this.stop_) { return }
    }

    this.staff_ = {}

    // Sort by name
    this.staffArray_.sort((a, b) => {
      if (a.employee.full_name < b.employee.full_name) { return -1 }
      if (a.employee.full_name > b.employee.full_name) { return 1 }
      return 0
    })

    this.staffArrayFiltered_ = this.staffArray_

    this.reportBuilder_ = new ReportBuilder(this.from_, this.to_, this.staffArrayFiltered_)
  }

  subFilter() {
    const search_str = this.filterName_.toLowerCase().replace(/[^\s0-9A-Za-zА-Яа-яЁё-]/, '').replace(/\s+/g, ' ').trim()
    this.staffArrayFiltered_ = []
    this.staffArrayFiltered_ = this.staffArray_.filter((staff) => {
      let surname_name = `${staff.employee.surname} ${staff.employee.name}`
      let name_surname = `${staff.employee.name} ${staff.employee.surname}`

      surname_name = surname_name.toLowerCase()
      name_surname = name_surname.toLowerCase()

      return (surname_name.match(new RegExp(search_str)) || name_surname.match(new RegExp(search_str)))
    })
    this.reportBuilder_ = new ReportBuilder(this.from_, this.to_, this.staffArrayFiltered_)
    this.onNewPageSize()
  }

  createReport() {
    this.report_ = []
    this.updatePages()

    if (!this.reportBuilder_) { return }

    const start = (this.page_ - 1) * this.pageSize_
    if (start >= this.staffArrayFiltered_.length) { m.redraw(); return }

    let end = (this.page_) * this.pageSize_
    if (end > this.staffArrayFiltered_.length) { end = this.staffArrayFiltered_.length }

    this.report_ = this.reportBuilder_.build(start, end, this.props_.selectedProps_ || null)
    m.redraw()
  }

  onNewPageSize() {
    this.pages_ = Math.floor(this.staffArrayFiltered_.length / this.pageSize_)
    if (this.staffArrayFiltered_.length % this.pageSize_) { ++this.pages_ }
    this.page_ = 1
    this.createReport()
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
        this.to_ = now.minus({ months: 1 }).endOf('month')
        break
      default: break
    }
  }

  updatePages() {
    this.navPages_ = []
    if (this.pages_ <= MAX_PAGES) {
      for (let i = 0; i < this.pages_; ++i) {
        this.navPages_.push(i + 1)
      }
    } else if (this.page_ <= (MAX_PAGES - 1) / 2) {
      for (let i = 0; i < MAX_PAGES; ++i) {
        this.navPages_.push(i + 1)
      }
    } else if (this.page_ >= this.pages_ - (MAX_PAGES - 1) / 2) {
      for (let i = 0; i < MAX_PAGES; ++i) {
        this.navPages_.push(i + this.pages_ - MAX_PAGES + 1)
      }
    } else {
      for (let i = 0; i < MAX_PAGES; ++i) {
        this.navPages_.push(i + this.page_ - (MAX_PAGES - 1) / 2)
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
          this.navPages_.map((page, idx) => m('li.page-item', { key: idx, class: this.page_ === page ? 'active' : '' }, m('a.page-link', {
            href: '#',
            onclick: event => { event.preventDefault(); this.page_ = page; this.createReport() }
          }, page))),
          m('li.page-item', { class: this.page_ === this.pages_ ? 'disabled' : '' }, m('a.page-link', {
            href: '#',
            onclick: event => { event.preventDefault(); ++this.page_; this.createReport() }
          }, m('i.fa.fa-angle-right'))),
          m('li.page-item', { class: this.page_ === this.pages_ ? 'disabled' : '' }, m('a.page-link', {
            href: '#',
            onclick: event => { event.preventDefault(); this.page_ = this.pages_; this.createReport() }
          }, m('i.fa.fa-angle-double-right')))
        ]), // ul
      ])
    ]) // nav
  }

  view() {
    return m('period_tt_report', [
      m('#period_tt_report_status'),

      m('.bg-light.px-2.py-2.mb-3', [
        // Form
        m('form', { onsubmit: e => { e.preventDefault(); this.onMakeReport() } }, [
          m('.row', [
            m('.col', m('.form-row', [
              m('.col-xl-auto.mb-2.mb-xl-0', [
                // Configs select
                m('.input-group', [
                  m('select.custom-select', {
                    value: this.config_ ? this.config_.uuid : '',
                    disabled: this.loading_,
                    onchange: m.withAttr('value', value => this.onConfigSelected(value))
                  }, [
                    m('option', { value: '', selected: this.config_ === null }, (this.documentSize_ < 1200 || this.documentSize_ > 1460) ? this.localized_.reportConfigSelectLabel : this.localized_.reportSelectLabel),
                    this.configs_.map(config => m('option', { value: config.uuid, selected: this.config_ && this.config_.uuid === config.uuid }, config.name))
                  ])
                ])
              ]),
              m('.col-lg-6.col-xl.mb-2.mb-xl-0', [
                // From
                m('.input-group.with-prepend', [
                  m('.input-group-prepend', m('.input-group-text', this.localized_.globalSetIntervalFromLabel)),
                  m(DateTimeInput, { date_time: this.from_, on_change: dt => { this.from_ = dt.startOf('day') }, mode: 'date' })
                ]),
              ]),
              m('.col-lg-6.col-xl.mb-2.mb-xl-0', [
                // To
                m('.input-group.with-prepend', [
                  m('.input-group-prepend', m('.input-group-text', this.localized_.globalSetIntervalToLabel)),
                  m(DateTimeInput, { date_time: this.to_, on_change: dt => { this.to_ = dt.endOf('day') }, mode: 'date' })
                ]),
              ]),
              m('.col-xl', [
                m(SelectInput, {
                  name: this.localized_.globalAddFieldLabelShort,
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
              m('.col-xl-auto.mb-2.mb-xl-0', [
                m('.input-group.with-prepend', [
                  m('.input-group-prepend', m('.input-group-text', this.localized_.reportCountOnPage)),
                  m('select.custom-select', {
                    value: this.pageSize_,
                    onchange: m.withAttr('value', value => { this.pageSize_ = +value; this.onNewPageSize() })
                  }, [1, 5, 10, 15, 20, 25].map(num => m('option', { key: num, value: num, selected: num === this.pageSize_ }, num)))
                ])
              ]),
            ])),
            m('.col-lg-auto', [
              m('button.btn.btn-outline-dark.mr-2', { type: 'submit', disabled: this.loading_ || !this.config_ }, this.localized_.reportButtonShaping),
              this.staffArray_.length
                ? m('a.btn.btn-outline-dark',
                  {
                    role: 'button',
                    'data-toggle': 'collapse',
                    href: '#subFilterRow',
                    disabled: this.loading_ || !this.config_,
                    'aria-expanded': false,
                    'aria-controls': 'subFilterRow',
                    onclick: (event) => { event.preventDefault(); this.showSubFilter_ = !this.showSubFilter_ }
                  }, this.showSubFilter_ ? m('i.fa.fa-caret-up') : m('i.fa.fa-caret-down'))
                : null
            ]),
          ]),
        ]), // Form
        this.staffArray_.length ? m('#subFilterRow.form-row.mt-2.collapse', [
          m('.col-lg-7.mb-2.mb-lg-0', m(TextInput, {
            model: this,
            model_prop: 'filterName_',
            name: this.localized_.reportFilterNameLabelLong,
            type: 'search'
          })),
          m('.col-lg-5', m('button.btn.btn-outline-primary', { onclick: event => { event.preventDefault(); this.subFilter() } }, this.localized_.globalButtonApply))
        ]) : null
      ]),

      this.progress_ && this.progress_ < 100
        ? m('.mb-4', m(ProgressBar, {
          progress: this.progress_,
          stage: this.stage_
        }))
        : null,

      // Report
      m('.mb-4', this.report_),

      this.createPagination()
    ])
  }
}
