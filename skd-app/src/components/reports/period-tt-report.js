import m from 'mithril'
import { DateTime, Duration, Interval } from 'luxon'
import ExcelJS from 'exceljs'
import DateTimeInput from '../date-time/date-time-input'
import SelectInput from './select-input'
import AccessEvent from '../../models/access-event'
import StaffPropertyModel from '../../models/staff-property'
import DirectoryModel from '../../models/directory'
import AccessPoints from '../../models/access-point-v2/access-point'
import TtReportConfigModel from '../../models/tt-report-config'
import StaffModel from '../../models/staff'
import Status from '../status'
import ProgressBar from '../progress-bar'
import TimeTracker from './util/time-tracker'
import ReportBuilder from './util/report-builder'
import TextInput from '../common/controls/text-input'
import CustomDialog from '../common/custom-dialog'
import PdfCreate from './util/pdf-create'
import Popover from '../../../node_modules/bootstrap/js/src/popover'
import ExcelUtil from './util/excel-util'

const MAX_PAGES = 7
const LIGHT_BLUE = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'ADD8E6' }
}
const DARK_GREY = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'A9A9A9' }
}
const LIGHT_GREY = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'D3D3D3' }
}
const DARK_RED = { argb: 'FF0000' }
const DARK_GREEN = { argb: '008000' }
const PERIODS = {
  prev_day: 'За вчера',
  day: 'За сегодня',
  prev_week: 'За прошлую неделю',
  week: 'За текущую неделю',
  prev_month: 'За прошлый месяц',
  month: 'За текущий месяц'
}
export default class PeriodTtReport {
  constructor() {
    this.from_ = DateTime.local().startOf('day')
    this.to_ = DateTime.local().endOf('day')
    this.eventsCount_ = 0
    this.staff_ = {}
    this.staffArray_ = []
    this.staffArrayFiltered_ = []
    this.staffArrayGrouped_ = []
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

    this.selectedProps_ = []

    this.loading_ = false
    this.status_ = new Status()
    this.stop_ = false

    this.reportBuilder_ = null
    this.report_ = null
    this.showSubFilter_ = false

    this.staffFilterEmptyWorktime_ = '0'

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
    this.exporting_ = false
    this.format_ = 'CSV'
    this.delimeter_ = ';'
    this.pdfExportPairs_ = '0'
    this.xlsxViewType = 'CALENDAR'// or TABLE
    this.modalDialog_ = null

    this.selectedAdditionalFields_ = []
    this.groupBy_ = 'null'
    this.settingReportText = ''
  }

  oninit() {
    this.stop_ = false

    const selectedCfg = m.route.param('config')

    StaffPropertyModel.loadAll()
      .then(props => {
        this.props_ = props.filter(prop => prop.default !== true)
        return DirectoryModel.loadAll()
      })
      .then(dirs => {
        this.dirs_ = dirs.sort()
        return AccessPoints.loadAll()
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
    setTimeout(() => {
      m.mount(document.getElementById('period_tt_report_status'), this.status_)
    })
  }

  onupdate() {
    const popoverTriggerList = document.querySelectorAll('[data-toggle="popover"]')
    // eslint-disable-next-line no-unused-vars
    const popoverList = [...popoverTriggerList].map(item => new Popover(item))
  }

  onremove() {
    this.stop_ = true
    document.removeEventListener('resize', this.onResize_)
  }

  onError(err, dsc) {
    dsc = dsc || 'Ошибка при загрузке данных 22'
    if (err.status === 401) { m.route.set('/login', { redirect: '/reports/tt_export' }); return }
    this.status_.error = `${dsc}: ${err.message}`
  }

  showDialogDeclinePdf() {
    this.modalDialog_ = m(
      CustomDialog, {
        header: 'Превышено максимальный размер выгрузки',
        body: m('p', ['Количество сотрудников для выгрузки в PDF не должно быть больше 5000 человек,', m('br'),
          'максимальная глубина выгрузки в PDF - 3 месяца',
          m('p.mt-3', 'Если вам необходимо выгрузить больше данных - исползьуйте форматы CSV, JSON или XLSX', m('br'),
            'или используйте фильтр')]),
        showCancelBtn: false,
        showConfirmBtn: false,
        cancelCb: async () => {
          this.modalDialog_ = null
        },
      }
    )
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
      this.staffFilterEmptyWorktime_ = '0'
      this.filterName_ = ''
      this.report_ = []
      this.status_.clear()
      this.loading_ = true
      this.staffArray_ = []
      this.staffArrayFiltered_ = []
      this.stage_ = 'Загрузка персонала'
      this.staff_ = await this.preloadStaff()

      if (Object.keys(this.staff_).length === 0) {
        this.status_.warning = 'Нет сотрудников соответствующих критериям отбора!'
        this.loading_ = false
        m.redraw()
        return
      }

      this.stage_ = 'Обработка журнала событий'
      const tracker = new TimeTracker({ config: this.config_, staff: this.staff_ })

      const calcModeByZone = !(this.config_.inner_zones.length && this.config_.outer_zones.length)

      // Calculate overall events count
      this.eventsCount_ = await AccessEvent.count(this.from_.toJSDate(), this.to_.toJSDate())

      let res = {}
      let processed = 0
      do {
        res = await AccessEvent.find(this.from_.toJSDate(), this.to_.toJSDate(), res.cursor)
        for (const event of res.events) {
          // await tracker.handleAccess(event, calcModeByZone) // calcModeByZone is true - no check config zone, false - check config zone, default - false
          if (this.config_.use_zones) {
            await tracker.handleAccess(event, calcModeByZone)
          } else {
            await tracker.handleAccess(event, true)
          }
        }

        processed += res.events.length
        this.progress_ = Math.round((processed * 100) / this.eventsCount_)

        if (this.stop_) { return }
      } while (res.cursor)

      if (this.config_.use_zones && !this.config_.count_time_mode) {
        for (const user in this.staff_) {
          const days = this.staff_[user].track
          for (const day in days) {
            if (days[day].passages) {
              const tempFirst = days[day].passages.reverse().find(elem => elem.type === 'ENTRANCE')
              if (tempFirst) { days[day].first = tempFirst.time }
            }
            if (day.passages) {
              const tempLast = days[day].passages.find(elem => elem.type === 'EXIT')
              if (tempLast) { days[day].last = tempLast.time }
            }
          }
        }
      }

      this.stage_ = 'Расчёт нарушений'
      await this.calculateViolations()

      if (this.config_.count_time_mode) {
        this.stage_ = 'Определение пар проходов'
        await this.calculatePairsPassages()
      }

      this.staffArraySorted_ = []
      if (this.groupBy_ && this.groupBy_ !== 'null') {
        this.groupingByProp(this.groupBy_)
      }
      this.reportBuilder_ = new ReportBuilder(this.from_, this.to_,
        this.staffArrayFiltered_, this.staffArraySorted_,
        this.config_.lunch_break_mode, this.config_.lunch_break, this.config_.count_time_mode,
        Duration.fromObject({ minutes: this.config_.work_day_length_min }))
      this.onNewPageSize()
    } catch (err) {
      this.status_.error = `Ошибка во время формирования отчёта: ${err.message}`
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
            let diff = data.last.diff(data.first)
            if (this.config_.lunch_break_mode) {
              diff = diff.minus({ minutes: this.config_.lunch_break })
            }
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

    // this.reportBuilder_ = new ReportBuilder(this.from_, this.to_, this.staffArrayFiltered_)
  }

  async calculatePairsPassages() {
    const ids = Object.keys(this.staffArrayFiltered_)

    await new Promise(resolve => window.setTimeout(() => {
      for (let i = 0; i < ids.length; i++) {
        const ctx = this.staffArrayFiltered_[ids[i]]
        for (const date in ctx.track) {
          const dayData = ctx.track[date]
          let pairsCounter = 0
          if (dayData.passages) {
            for (let j = dayData.passages.length - 1; j >= 0; j--) {
              if (!dayData.pairsPassages) {
                dayData.pairsPassages = []
              }
              if (dayData.pairsPassages.length === 0) {
                if (dayData.passages[j].type === 'ENTRANCE') {
                  dayData.pairsPassages.push({
                    enterance: dayData.passages[j],
                  })
                  pairsCounter++
                }
              } else {
                switch (dayData.passages[j].type) {
                  case 'EXIT':
                    if (dayData.pairsPassages[pairsCounter - 1].enterance && !dayData.pairsPassages[pairsCounter - 1].exit) {
                      dayData.pairsPassages[pairsCounter - 1].exit = dayData.passages[j]
                    } else {
                      dayData.pairsPassages.push({
                        exit: dayData.passages[j],
                      })
                      pairsCounter++
                    }
                    break
                  case 'ENTRANCE':
                    dayData.pairsPassages.push({
                      enterance: dayData.passages[j],
                    })
                    pairsCounter++
                    break
                  default:
                    break
                }
              }
            }
            if (dayData.pairsPassages) {
              for (let y = 0; y < dayData.pairsPassages.length; y++) {
                const pair = dayData.pairsPassages[y]
                if (pair.exit && pair.enterance) {
                  pair.lengthPair = pair.exit.time.diff(pair.enterance.time)
                  if (dayData.durationWithPairs) {
                    dayData.durationWithPairs = dayData.durationWithPairs.plus(pair.lengthPair)
                  } else { dayData.durationWithPairs = pair.lengthPair }
                } else {
                  dayData.isWithoutPair = true
                }
              }
              const dayLength = Duration.fromObject({ minutes: this.config_.work_day_length_min })
              if (this.config_.lunch_break_mode && dayData.durationWithPairs) {
                dayData.hasViolationsWithPairs = dayData.durationWithPairs.minus({ minutes: this.config_.lunch_break }) < dayLength
              } else {
                dayData.hasViolationsWithPairs = dayData.durationWithPairs < dayLength
              }
              if (dayData.pairsPassages[0]) {
                dayData.first = dayData.pairsPassages[0].enterance.time
              }
              let isLastUpdate = false
              // eslint-disable-next-line for-direction
              for (let t = dayData.pairsPassages.length - 1; t >= 0; t--) {
                if (dayData.pairsPassages[t] && dayData.pairsPassages[t].exit) {
                  dayData.last = dayData.pairsPassages[t].exit.time
                  isLastUpdate = true
                  break
                }
              }
              if (!isLastUpdate && dayData.pairsPassages[0]) {
                dayData.last = dayData.pairsPassages[0].enterance.time
              }
            }
          }
        }
        this.progress_ = Math.ceil(((i + 1) * 100) / ids.length)
        m.redraw()
      }
      resolve()
    }, 3))
  }

  groupingByProp(prop) {
    if (prop) {
      const groupsArr = this.staffArrayFiltered_.reduce((groups, item) => {
        const group = (groups[item.employee.data_[prop]] || [])
        group.push(item)
        groups[item.employee.data_[prop]] = group
        return groups
      }, {})
      this.staffArrayGrouped_ = groupsArr
      this.staffArraySorted_ = []
      this.staffArrayGrouped_ = Object.values(this.staffArrayGrouped_)
      this.staffArrayGrouped_.map(item => item.map(elem => this.staffArraySorted_.push(elem)))
    }
  }

  subFilter() {
    const search_str = this.filterName_.toLowerCase().replace(/[^\s0-9A-Za-zА-Яа-яЁё-]/, '').replace(/\s+/g, ' ').trim()
    this.staffArrayFiltered_ = []
    const filterEmptyWorktimeMode = this.staffFilterEmptyWorktime_
    this.staffArrayFiltered_ = this.staffArray_.filter((staff) => {
      let surname_name = `${staff.employee.surname} ${staff.employee.name}`
      let name_surname = `${staff.employee.name} ${staff.employee.surname}`
      const track = staff.track

      surname_name = surname_name.toLowerCase()
      name_surname = name_surname.toLowerCase()

      switch (filterEmptyWorktimeMode) {
        case '1': // with worktime
          return ((surname_name.match(new RegExp(search_str)) || name_surname.match(new RegExp(search_str))) && Object.entries(track).length !== 0)
        case '2': // worktime is empty
          return ((surname_name.match(new RegExp(search_str)) || name_surname.match(new RegExp(search_str))) && Object.entries(track).length === 0)
        default:
          return (surname_name.match(new RegExp(search_str)) || name_surname.match(new RegExp(search_str)))
      }
    })
    this.groupingByProp(this.groupBy_)
    this.reportBuilder_ = new ReportBuilder(this.from_, this.to_,
      this.staffArrayFiltered_, this.staffArraySorted_,
      this.config_.lunch_break_mode, this.config_.lunch_break, this.config_.count_time_mode,
      Duration.fromObject({ minutes: this.config_.work_day_length_min }))
    this.onNewPageSize()
  }

  createReport() {
    this.report_ = []
    this.updatePages()

    if (!this.reportBuilder_) { return }

    const start = (this.page_ - 1) * this.pageSize_

    let end = (this.page_) * this.pageSize_
    if (end > this.staffArrayFiltered_.length) { end = this.staffArrayFiltered_.length }

    this.report_ = this.reportBuilder_.build(start, end, this.selectedAdditionalFields_ || [], this.groupBy_ && this.groupBy_ !== 'null', this.groupBy_)
    m.redraw()
    const popoverTriggerList = document.querySelectorAll('[data-toggle="popover"]')
    // eslint-disable-next-line no-unused-vars
    const popoverList = [...popoverTriggerList].map(item => new Popover(item))
  }

  onNewPageSize() {
    this.pages_ = Math.floor(this.staffArrayFiltered_.length / this.pageSize_)
    if (this.staffArrayFiltered_.length % this.pageSize_) { ++this.pages_ }
    this.page_ = 1
    this.createReport()
  }

  onConfigSelected(uuid) {
    if (!uuid) { this.config_ = null; this.settingReportText = ''; return }
    this.config_ = this.configs_.find(config => config.uuid === uuid) || null

    if (!this.config_) { this.settingReportText = ''; return }

    this.settingReportText = `<b>Период:</b> ${PERIODS[this.config_.period]}<br>
    <b>Начало рабочего дня:</b> ${this.config_.work_start_time}<br>
    <b>Длительность рабочего дня:</b> ${Duration.fromObject({ minutes: this.config_.work_day_length_min }).toFormat('hh:MM')}<br>
    <b>Длительность обеденного перерыва:</b> ${this.config_.lunch_break ? this.config_.lunch_break : 0} мин<br>
    <b>Учитывать обед в расчете конца рабочего дня:</b> ${this.config_.lunch_calc_day_end ? 'да' : 'нет'}<br>
    <b>Окончание рабочего дня:</b> ${this.config_.work_end_time}<br>
    <b>Учитывать зоны:</b> ${this.config_.use_zones ? 'да' : 'нет'}<br>
    ${this.config_.use_zones ? '<b>Внешние зоны:</b>' : ''}
    ${this.config_.use_zones ? `${this.config_.outer_zones}</br>` : ''}
    ${this.config_.use_zones ? '<b>Внутренние зоны:</b>' : ''}
    ${this.config_.use_zones ? `${this.config_.inner_zones}<br>` : ''}
    <b>Учитывать проходы в течении дня:</b> ${this.config_.count_time_mode ? 'да' : 'нет'}<br>
    <b>Учитывать перерыв на обед:</b> ${this.config_.lunch_break_mode ? 'да' : 'нет'}`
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

  async generateJSON() {
    const result = []
    if (this.staffArrayGrouped_.length !== 0) {
      this.staffArrayGrouped_.forEach(item => {
        result.push({
          group_name: item[0].employee.data_[this.groupBy_],
          group_data: item.map(i => ({
            full_name: i.employee.full_name,
            track: i.track,
            additional_fields: this.selectedAdditionalFields_.map(field => {
              const addProp = field.value
              return { [addProp]: i.employee.data_[addProp] }
            })
          }))
        })
      })
      return JSON.stringify(result)
    }
    this.staffArrayFiltered_.forEach(item => {
      result.push({
        full_name: item.employee.full_name,
        track: item.track,
        additional_fields: this.selectedAdditionalFields_.map(field => {
          const addProp = field.value
          return { [addProp]: item.employee.data_[addProp] }
        })
      })
    })
    return JSON.stringify(result)
  }

  async generateCSV() {
    const rows = ['\uFEFF']
    let counter = 0
    rows.push(`Режим расчета рабочего времени: ${this.config_.count_time_mode ? 'учет проходов в течении дня\n' : 'первый проход - последний проход\n'}`)
    rows.push(`Учет перерыва на обед: ${this.config_.lunch_break_mode ? 'да\n' : 'нет\n'}`)
    rows.push('\n')
    const parsedArr = this.groupBy_ === 'null' ? this.staffArrayFiltered_ : this.parseStaffGrouped(this.staffArrayGrouped_)
    const arr = parsedArr.map(async item => new Promise((res) => window.setTimeout(() => {
      counter++
      const additionalFields = []
      if (typeof item === 'object') {
        rows.push(`${item.employee.full_name}\n`)
        if (this.selectedAdditionalFields_.length) {
          this.selectedAdditionalFields_.forEach(i => {
            additionalFields.push(item.employee.data_[i.value])
          })
          const notEmptyAdditionalField = additionalFields.filter(elem => elem !== undefined)
          rows.push(`${notEmptyAdditionalField.join(', ')}\n`)
        }
        if (this.config_.count_time_mode) {
          rows.push('Дата;День недели;Первый проход;Последний проход;Продолжительность;Пары проходов\n')
        } else {
          rows.push('Дата;День недели;Первый проход;Последний проход;Продолжительность\n')
        }
        let day = this.from_
        while (day.ts < this.to_.ts) {
          const data = item.track[day.toFormat('dd.MM.yyyy')]
          const first = data ? data.first.toFormat('HH:mm') : ''
          const last = data ? data.last.toFormat('HH:mm') : ''
          let duration = ''
          const pairs = []
          let pairsText = ''

          if (this.config_.count_time_mode) {
            duration = data ? data.durationWithPairs : null
            if (data) {
              for (const pair in data.pairsPassages) {
                pairs.push({
                  enter: data.pairsPassages[pair].enterance ? data.pairsPassages[pair].enterance.time.toFormat('HH:mm') : '??:??',
                  exit: data.pairsPassages[pair].exit ? data.pairsPassages[pair].exit.time.toFormat('HH:mm') : '??:??',
                  duration: data.pairsPassages[pair].lengthPair ? data.pairsPassages[pair].lengthPair.toFormat('h:mm') : '??:??'
                })
                pairsText += `${pairs[pair].enter} - ${pairs[pair].exit} = ${pairs[pair].duration} | `
              }
            }
          } else {
            duration = data ? data.last.diff(data.first) : ''
          }
          if (this.config_.lunch_break_mode && duration) {
            duration = duration.minus({ minutes: this.config_.lunch_break })
          }
          if (duration) {
            const temp = duration.toFormat('h:mm').split(':')
            if (temp[0] >= 0 && temp[1] >= 0) {
              duration = duration.toFormat('h:mm')
            } else {
              duration = '0:00'
            }
          } else {
            duration = ''
          }

          const interval = `${first}${this.delimeter_}${last}${this.delimeter_}${duration}${this.delimeter_}${pairsText}`

          rows.push(
            `${day.toFormat('dd.MM.yyyy')}${this.delimeter_}${day.weekdayLong}${this.delimeter_}${interval}\n`
          )
          day = day.plus({ days: 1 })
        }
      } else {
        rows.push(`${item}\n` || '\n')
      }
      this.progress_ = Math.ceil((counter * 100) / this.staffArrayFiltered_.length)
      m.redraw()
      res()
    }, 3)))
    Promise.all(arr).then(() => {
      const file = new Blob(rows, { endings: 'native', type: 'binary' })
      this.createFileLink(file)
    })
  }

  createFileLink(file) {
    const url = window.URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    let ext
    switch (this.format_) {
      case 'JSON':
        ext = '.json'
        break
      case 'XLSX':
        ext = '.xlsx'
        break
      case 'CSV':
        ext = '.csv'
        break
      default:
        ext = '.txt'
        break
    }
    link.download = `tt_export_${DateTime.local().toFormat('dd.MM.yyyy__HH:mm')}${ext}`
    document.body.append(link)
    link.click()
    window.setImmediate(() => {
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
    })
  }

  generateXLS() {
    this.excelUnil = new ExcelUtil(this.from_, this.to_, this.config_.count_time_mode, this.config_.work_start_time,
      this.config_.work_end_time, this.config_.work_day_length_min, this.config_.lunch_break_mode, this.config_.lunch_break)
    const workbook = new ExcelJS.Workbook()
    workbook.created = new Date()
    const sheet = workbook.addWorksheet(`Отчет за ${this.from_.toFormat('dd.MM.yyyy')}-${this.to_.toFormat('dd.MM.yyyy')}`)
    this.excelUnil.setInfoHeader(sheet, this.config_.count_time_mode, `${this.from_.toFormat('dd.MM.yyyy')} - ${this.to_.toFormat('dd.MM.yyyy')}`, this.config_.lunch_break_mode)
    switch (this.xlsxViewType) {
      case 'CALENDAR':
        Promise.all(this.generateCalendarXLSX(sheet)).then(async () => {
          this.excelUnil.generateLegend(workbook)
          const file = await workbook.xlsx.writeBuffer().then((data) => new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
          this.createFileLink(file)
        })
        break
      case 'TABLE':
        Promise.all(this.generateTableXLSX(sheet)).then(async () => {
          const file = await workbook.xlsx.writeBuffer().then((data) => new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
          this.createFileLink(file)
        })
        break
      default:
        Promise.all(this.generateTableXLSX(sheet)).then(async () => {
          const file = await workbook.xlsx.writeBuffer().then((data) => new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
          this.createFileLink(file)
        })
        break
    }
  }

  generateCalendarXLSX(sheet) {
    let rowNum = 7
    let count = 0
    const parsedArr = this.groupBy_ === 'null' ? this.staffArrayFiltered_ : this.parseStaffGrouped(this.staffArrayGrouped_)
    const arr = parsedArr.map(async item => new Promise((res) => window.setTimeout(() => {
      count++
      if (typeof item === 'object') {
        const rowName = sheet.getRow(rowNum)
        const additionalFields = []
        rowName.values = [item.employee.full_name]
        rowName.font = { bold: true }
        this.excelUnil.setRowBackground(rowName, DARK_GREY)
        sheet.mergeCells(`A${rowNum}:P${rowNum}`)
        sheet.getCell(`A${rowNum}`).border = {
          top: { style: 'thin' },
          right: { style: 'thin' }
        }
        if (this.selectedAdditionalFields_.length) {
          rowNum++
          this.selectedAdditionalFields_.forEach(i => {
            additionalFields.push(item.employee.data_[i.value])
          })
          const notEmptyAdditionalField = additionalFields.filter(elem => elem !== undefined)
          const rowAddFielsd = sheet.getRow(rowNum)
          rowAddFielsd.values = [notEmptyAdditionalField.join(', ')]
          this.excelUnil.setRowBackground(rowAddFielsd, DARK_GREY)
          sheet.mergeCells(`A${rowNum}:P${rowNum}`)
          sheet.getCell(`A${rowNum}`).border = {
            bottom: { style: 'thin' },
            right: { style: 'thin' }
          }
        } else {
          sheet.getCell(`A${rowNum}`).border = {
            top: { style: 'thin' },
            bottom: { style: 'thin' },
            right: { style: 'thin' }
          }
        }

        rowNum++
        rowNum = this.excelUnil.generateMonths(sheet, rowNum, item.track)
      } else {
        sheet.getCell(`A${rowNum}`).value = item || ''
        sheet.getCell(`A${rowNum}`).border = {
          top: { style: 'thin' },
          right: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
        }
        sheet.getCell(`A${rowNum}`).font = { bold: true }
        sheet.mergeCells(`A${rowNum}: P${rowNum}`)
      }
      rowNum++
      this.progress_ = Math.ceil((count * 100) / this.staffArrayFiltered_.length)
      m.redraw()
      res()
    }, 3)))
    sheet.getColumn('A').width = 29
    sheet.getColumn('B').width = 20
    return arr
  }

  generateTableXLSX(sheet) {
    let rowNum = 7
    let count = 0
    let colunmCount = 'I'
    if (this.config_.count_time_mode) {
      colunmCount = 'J'
    }
    const totalRows = Interval.fromDateTimes(this.from_, this.to_).toDuration('days').toObject().days * this.staffArrayFiltered_.length
    const parsedArr = this.groupBy_ === 'null' ? this.staffArrayFiltered_ : this.parseStaffGrouped(this.staffArrayGrouped_)
    const arr = parsedArr.map(async item => new Promise((res) => window.setTimeout(() => {
      count++
      if (typeof item === 'object') {
        let total = Duration.fromObject({ milliseconds: 0 })
        let overwork = Duration.fromObject({ milliseconds: 0 })
        let underwork = Duration.fromObject({ milliseconds: 0 })
        const rowName = sheet.getRow(rowNum)
        const additionalFields = []
        let workStart = DateTime.fromFormat(this.config_.work_start_time, 'HH:mm')
        let workEnd = DateTime.fromFormat(this.config_.work_end_time, 'HH:mm')
        rowName.values = [item.employee.full_name]
        rowName.font = { bold: true }
        sheet.mergeCells(`A${rowNum}:${colunmCount}${rowNum}`)
        sheet.getCell(`A${rowNum}`).border = {
          top: { style: 'thin' },
          right: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
        }
        this.excelUnil.setRowBackground(rowName, DARK_GREY)
        if (this.selectedAdditionalFields_.length) {
          rowNum++
          this.selectedAdditionalFields_.forEach(i => {
            additionalFields.push(item.employee.data_[i.value])
          })
          const notEmptyAdditionalField = additionalFields.filter(elem => elem !== undefined)
          const rowAddFielsd = sheet.getRow(rowNum)
          rowAddFielsd.values = [notEmptyAdditionalField.join(', ')]
          this.excelUnil.setRowBackground(rowAddFielsd, LIGHT_GREY)
          sheet.mergeCells(`A${rowNum}:${colunmCount}${rowNum}`)
          sheet.getCell(`A${rowNum}`).border = {
            top: { style: 'thin' },
            right: { style: 'thin' },
            left: { style: 'thin' },
            bottom: { style: 'thin' },
          }
        }
        rowNum++
        const rowHeader = sheet.getRow(rowNum)
        const headerText = ['Дата', 'День недели', 'Первый проход', 'Опоздание', 'Последний проход', 'Уход раньше', 'Продолжительность', 'Недоработка', 'Пеработка']
        if (this.config_.count_time_mode) {
          rowHeader.values = headerText.concat(['Пары проходов'])
        } else {
          rowHeader.values = headerText
        }
        rowHeader.eachCell((cell) => {
          cell.alignment = { vertical: 'middle', horizontal: 'center' }
          cell.border = {
            top: { style: 'thin' },
            right: { style: 'thin' },
            left: { style: 'thin' },
            bottom: { style: 'thin' },
          }
        })
        this.excelUnil.setRowBackground(rowHeader, LIGHT_BLUE)
        let day = this.from_
        while (day.ts < this.to_.ts) {
          rowNum++
          const rowInfo = sheet.getRow(rowNum)
          const data = item.track[day.toFormat('dd.MM.yyyy')]
          if (data) {
            workStart = workStart.set({ day: data.first.day, month: data.first.month, year: data.first.year })
            workEnd = workEnd.set({ day: data.last.day, month: data.last.month, year: data.last.year })
          }
          const first = data ? data.first.toFormat('HH:mm') : ''
          const last = data ? data.last.toFormat('HH:mm') : ''
          // eslint-disable-next-line no-nested-ternary
          const earlier = data ? (workEnd.diff(data.last) <= 0 ? '' : workEnd.diff(data.last).toFormat('h:mm')) : ''
          // eslint-disable-next-line no-nested-ternary
          const later = data ? (data.first.diff(workStart) <= 0 ? '' : data.first.diff(workStart).toFormat('h:mm')) : ''
          let duration = ''
          const pairs = []
          let pairsText = ''
          const dayLength = Duration.fromObject({ minutes: this.config_.work_day_length_min })
          let diff = Duration.fromObject({ milliseconds: 0 })
          if (this.config_.count_time_mode) {
            duration = data ? data.durationWithPairs : null
            if (data) {
              for (const pair in data.pairsPassages) {
                pairs.push({
                  enter: data.pairsPassages[pair].enterance ? data.pairsPassages[pair].enterance.time.toFormat('HH:mm') : '??:??',
                  exit: data.pairsPassages[pair].exit ? data.pairsPassages[pair].exit.time.toFormat('HH:mm') : '??:??',
                  duration: data.pairsPassages[pair].lengthPair ? data.pairsPassages[pair].lengthPair.toFormat('h:mm') : '??:??'
                })
                pairsText += `${pairs[pair].enter} - ${pairs[pair].exit} = ${pairs[pair].duration}\r`
              }
            }
          } else {
            duration = data ? data.last.diff(data.first) : ''
          }
          if (this.config_.lunch_break_mode && duration) {
            duration = duration.minus({ minutes: this.config_.lunch_break })
          }
          if (duration) {
            const temp = duration.toFormat('h:mm').split(':')
            diff = dayLength.minus(duration)
            if (temp[0] >= 0 && temp[1] >= 0) {
              total = total.plus(duration)
              duration = duration.toFormat('h:mm')
            } else {
              duration = '0:00'
            }
          } else {
            duration = ''
          }
          if (diff < 0) { overwork = overwork.plus(diff) } else {
            underwork = underwork.plus(diff)
          }
          const under = data && diff > 0 ? diff.toFormat('h:mm') : ''
          const over = data && diff < 0 ? diff.toFormat('h:mm') : ''
          const interval = [first, later, last, earlier, duration,
            under, over.replaceAll('-', ''), this.config_.count_time_mode ? pairsText : null]

          rowInfo.values = [day.toFormat('dd.MM.yyyy'), day.weekdayLong].concat(interval)
          if (day.weekdayLong === 'суббота' || day.weekdayLong === 'воскресенье') {
            this.excelUnil.setRowBackground(rowInfo, LIGHT_GREY)
          }
          sheet.getCell(`G${rowNum}`).font = { color: diff > 0 ? DARK_RED : DARK_GREEN }

          day = day.plus({ days: 1 })
          rowInfo.eachCell((cell) => {
            cell.alignment = { vertical: 'middle', horizontal: 'center' }
            cell.border = {
              top: { style: 'thin' },
              right: { style: 'thin' },
              left: { style: 'thin' },
              bottom: { style: 'thin' },
            }
          })
          this.progress_ = Math.ceil((count * 100) / totalRows)
        }
        rowNum++
        const rowTotal = sheet.getRow(rowNum)
        rowTotal.font = { bold: true }
        rowTotal.values = ['Всего', '', '', '', '', '', total.toFormat('h:mm'), underwork.toFormat('h:mm'), overwork.toFormat('h:mm').replaceAll('-', ''), this.config_.count_time_mode ? '' : null]
        this.excelUnil.setRowBackground(rowTotal, LIGHT_GREY)
        rowTotal.eachCell((cell) => {
          cell.alignment = { vertical: 'middle', horizontal: 'right' }
          cell.border = {
            top: { style: 'thin' },
            right: { style: 'thin' },
            left: { style: 'thin' },
            bottom: { style: 'thin' },
          }
        })
      } else {
        sheet.getCell(`A${rowNum}`).value = item || ''
        sheet.getCell(`A${rowNum}`).border = {
          top: { style: 'thin' },
          right: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
        }
        sheet.getCell(`A${rowNum}`).font = { bold: true }
        sheet.mergeCells(`A${rowNum}: ${colunmCount}${rowNum}`)
      }
      rowNum++
      rowNum++
      this.progress_ = Math.ceil((count * 100) / this.staffArrayFiltered_.length)
      m.redraw()
      res()
    }, 3)))
    sheet.getColumn('A').width = 29
    sheet.getColumn('B').width = 20
    sheet.getColumn('C').width = 13
    sheet.getColumn('D').width = 10
    sheet.getColumn('E').width = 17
    sheet.getColumn('F').width = 12
    sheet.getColumn('G').width = 17.5
    sheet.getColumn('H').width = 12
    sheet.getColumn('I').width = 10
    if (this.config_.count_time_mode) {
      sheet.getColumn('I').width = 10
      sheet.getColumn('J').width = 17
    } else {
      sheet.getColumn('I').width = 17
    }
    return arr
  }

  parseStaffGrouped(arr) {
    const parsedArr = []
    arr.forEach(elem => {
      parsedArr.push(elem[0].employee.data_[this.groupBy_])
      parsedArr.push(...elem)
    })
    return parsedArr
  }

  async onExport() {
    this.exporting_ = true

    try {
      let file
      let countMonth
      // eslint-disable-next-line no-unused-vars
      let rows
      switch (this.format_) {
        case 'PDF':
          countMonth = this.to_.diff(this.from_, 'months').toObject().months
          if (this.staffArrayFiltered_.length <= 5000 && countMonth <= 3) {
            const data = {
              from: this.from_,
              to: this.to_,
              staff: this.groupBy_ === 'null' ? this.staffArrayFiltered_ : this.parseStaffGrouped(this.staffArrayGrouped_),
              additional_fields: this.selectedAdditionalFields_,
              count_time_mode: this.config_.count_time_mode,
              lunch_break_mode_: this.config_.lunch_break_mode,
              lunch_break_length_: this.config_.lunch_break,
              export_pairs_: this.pdfExportPairs_
            }
            const pdf = new PdfCreate(data)
            file = pdf.createPdf()
          } else {
            this.showDialogDeclinePdf()
          }
          break
        case 'XLSX':
          this.stage_ = 'Генерация XLSX'
          await this.generateXLS()
          break
        case 'JSON':
          this.stage_ = 'Генерация JSON'
          file = new Blob([await this.generateJSON()])
          this.createFileLink(file)
          break
        case 'CSV':
          this.stage_ = 'Генерация CSV'
          await this.generateCSV()
          break
        default:
      }
    } catch (err) {
      if (err.status === 401) { m.route.set('/login', { redirect: '/reports/period_tt_report' }); return }
      this.status_.error = `Ошибка во время экспорта: ${err.message}`
    }
  }

  onRemoveAdditionalField(index) {
    this.selectedAdditionalFields_.splice(index, 1)
  }

  view() {
    return m('period_tt_report', [
      m('#period_tt_report_status'),

      m('.bg-light.px-2.py-2.mb-3', [
        // Form
        m('form', { onsubmit: e => { e.preventDefault(); this.onMakeReport() } }, [
          m('.row', [
            m('.col', [m('.form-row', [
              m('.col-xl-auto.mb-2.mb-xl-0', [
                // Configs select
                m('.input-group', [
                  m('select.custom-select', {
                    value: this.config_ ? this.config_.uuid : '',
                    disabled: this.loading_,
                    onchange: m.withAttr('value', value => this.onConfigSelected(value))
                  }, [
                    m('option', { value: '', selected: this.config_ === null }, (this.documentSize_ < 1200 || this.documentSize_ > 1460) ? 'Выберите конфигурацию отчёта' : 'Выберите отчёт'),
                    this.configs_.map(config => m('option', { value: config.uuid, selected: this.config_ && this.config_.uuid === config.uuid }, config.name))
                  ])
                ])
              ]),
              m('.col-lg-6.col-xl.mb-2.mb-xl-0', [
                // From
                m('.input-group.with-prepend', [
                  m('.input-group-prepend', m('.input-group-text', 'C')),
                  m(DateTimeInput, { date_time: this.from_, on_change: dt => { this.from_ = dt.startOf('day') }, mode: 'date' })
                ]),
              ]),
              m('.col-lg-6.col-xl.mb-2.mb-xl-0', [
                // To
                m('.input-group.with-prepend', [
                  m('.input-group-prepend', m('.input-group-text', 'По')),
                  m(DateTimeInput, {
                    date_time: this.to_, on_change: dt => { this.to_ = dt.endOf('day') }, mode: 'date', min_date_time: this.from_, max_date_time: this.to_
                  })
                ]),
              ]),
              m('.col-xl-auto.mb-2.mb-xl-0', [
                m('.input-group.with-prepend', [
                  m('.input-group-prepend', m('.input-group-text', 'Сотрудников на странице')),
                  m('select.custom-select', {
                    value: this.pageSize_,
                    onchange: m.withAttr('value', value => { this.pageSize_ = +value; this.onNewPageSize() })
                  }, [1, 5, 10, 15, 20, 25].map(num => m('option', { key: num, value: num, selected: num === this.pageSize_ }, num)))
                ])
              ]),
              m('.col-xl-auto.mb-2.mb-xl-0', [
                m('.input-group.with-prepend', [
                  m('.input-group-prepend', m('.input-group-text', 'Группировать по')),
                  m('select.custom-select', {
                    value: this.groupBy_,
                    onchange: m.withAttr('value', value => { this.groupBy_ = value; this.staffArrayGrouped_ = [] })
                  },
                  [{ name: null, display_name: 'Без группировки' }].concat(this.props_).map(item => m('option', { key: item.name, value: item.name, selected: item.name === this.groupBy_ }, item.display_name)))
                ])
              ]),
            ]),
            m('.form-row.mt-2',
              m('.form-inline', [
                this.selectedAdditionalFields_.map((select, index) => m('h5.mx-1.my-1', m('.badge.badge-primary.badge-pill.font-weight-normal.px-3', select.name, m('i.fas.fa-times.ml-2', { onclick: this.onRemoveAdditionalField.bind(this, index) }))))
              ]),
              m('.col-lg-auto', { style: 'display: flex;' }, [
                this.selectedAdditionalFields_.length < 10
                  ? m('button.btn.btn-outline-success.mr-1', {
                    onclick: (event) => {
                      event.preventDefault()
                      if (this.selectedAdditionalFields_.length < 10
                        && !this.selectedAdditionalFields_.find(item => item.value === this.props_.selectedProps_.value)
                        && this.props_.selectedProps_.value !== 'null') {
                        this.selectedAdditionalFields_.push(this.props_.selectedProps_)
                      }
                    },
                    disabled: this.loading_ || !this.config_
                  }, m('i.fas.fa-plus')) : null,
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
                })
              ])),
            m('.form-row.mt-2', m('.col-lg-auto', { style: 'display: flex;' }, [
              m('button.btn.btn-outline-dark', { type: 'submit', disabled: this.loading_ || !this.config_ }, 'Сформировать'),
              this.settingReportText ? m('i.fa.fa-info-circle.text-secondary', {
                style: { 'margin-left': '10px', 'align-self': 'center' },
                'data-toggle': 'popover',
                'data-content': this.settingReportText,
                'data-html': 'true',
                'data-trigger': 'hover',
                title: 'Настройки отчета',
              }) : null,
            ]))]),
          ]),
        ]), // Form
        this.staffArray_.length
          ? m('.form-row.mt-2', m('.col-lg-auto', m('details', [
            m('summary', ['Фильтры ',
              this.staffFilterEmptyWorktime_ !== '0' || this.filterName_
                ? m('i.fa.fa-filter.text-primary', { style: 'font-size: 12px;' }) : null]),
            this.staffArray_.length ? m('#subFilterRow.form-row.mt-2', [
              m('.col-lg-5', m(TextInput, {
                model: this,
                model_prop: 'filterName_',
                name: 'Фильтр по фамилии и имени',
                type: 'search'
              })),
              m('.col-lg-5', m('.input-group.with-prepend', [
                m('.input-group-prepend', m('.input-group-text', 'Показывать сотрудников')),
                m('select.custom-select', {
                  value: this.staffFilterEmptyWorktime_,
                  onchange: m.withAttr('value', value => { this.staffFilterEmptyWorktime_ = value })
                },
                ['Все сотрудники', 'С рабочим временем', 'Без рабочего времени'].map(
                  (item, index) => m('option', { key: index, value: index, selected: index === this.staffFilterEmptyWorktime_ }, item)
                ))
              ])),
              m('.col-lg-2', m('button.btn.btn-outline-primary', { onclick: event => { event.preventDefault(); this.subFilter() } }, 'Применить'))
            ]) : null,
          ]))) : null,
        this.staffArray_.length ? m('.form-row.mt-2', [
          m('div', { class: this.format_ === 'CSV' || (this.format_ === 'PDF' && this.config_.count_time_mode) || this.format_ === 'XLSX' ? 'col-6 col-lg-4 col-xl-3' : 'col-lg-7 col-xl-5' }, m('select.custom-select.mr-2.mb-1', {
            value: this.format_,
            onchange: m.withAttr('value', value => { this.format_ = value })
          }, [
            m('option', { selected: this.format_ === 'CSV', value: 'CSV' }, 'Формат CSV'),
            m('option', { selected: this.format_ === 'JSON', value: 'JSON' }, 'Формат JSON'),
            m('option', { selected: this.format_ === 'PDF', value: 'PDF' }, 'Формат PDF'),
            m('option', { selected: this.format_ === 'XLSX', value: 'XLSX' }, 'Формат XLSX')
          ])),
          // Delimeter
          this.format_ === 'CSV' ? m('.col-6.col-lg-3.col-xl-2', m('select.custom-select.mr-2.mb-2', {
            value: this.delimeter_,
            oninput: m.withAttr('value', value => { this.delimeter_ = value })
          }, [
            m('option', { value: ';', selected: this.delimeter_ === ';' }, 'разделитель ";"'),
            m('option', { value: ',', selected: this.delimeter_ === ',' }, 'разделитель ","'),
            m('option', { value: '\t', selected: this.delimeter_ === '\t' }, 'разделитель табуляция'),
          ])) : null,
          this.format_ === 'PDF' && this.config_.count_time_mode ? m('.col-6.col-lg-3.col-xl-2', m('select.custom-select.mr-2.mb-2', {
            value: this.pdfExportPairs_,
            oninput: m.withAttr('value', value => { this.pdfExportPairs_ = value })
          }, [
            m('option', { value: '0', selected: this.pdfExportPairs_ === '0' }, 'не экспортировать проходы'),
            m('option', { value: '1', selected: this.pdfExportPairs_ === '1' }, 'экспортировать проходы')
          ])) : null,
          this.format_ === 'XLSX' ? m('.col-6.col-lg-3.col-xl-2', m('select.custom-select.mr-2.mb-2', {
            value: this.xlsxViewType,
            oninput: m.withAttr('value', value => { this.xlsxViewType = value })
          }, [
            m('option', { value: 'CALENDAR', selected: this.xlsxViewType === 'CALENDAR' }, 'календарный вид'),
            m('option', { value: 'TABLE', selected: this.xlsxViewType === 'TABLE' }, 'табличный вид')
          ])) : null,
          m('.col-lg-auto', m('button.btn.btn-outline-secondary', {
            onclick: () => this.onExport()
          }, 'скачать')),
        ]) : null,
      ]),

      this.progress_ && this.progress_ < 100
        ? m('.mb-4', m(ProgressBar, {
          progress: this.progress_,
          stage: this.stage_
        }))
        : null,

      // pdf create progress bar
      m('.mb-4#download_progress-bar'),

      // Report
      m('.mb-4', this.report_),

      this.createPagination(),
      this.modalDialog_,
    ])
  }
}
