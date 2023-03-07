import m from 'mithril'
import { DateTime } from 'luxon'
import DateTimeInput from '../date-time/date-time-input'
import Status from '../status'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import StaffFilter from './staff-filter'
import AccessEventModel from '../../models/access-event'
import StaffModel from '../../models/staff'
import StaffPropertyModel from '../../models/staff-property'
import DirectoryModel from '../../models/directory'

const FIELDS = [
  { id: 'uuid', name: 'UUID' }, { id: 'user_uuid', name: 'User UUID' }, { id: 'user_name', name: 'User full name' },
  { id: 'card_code', name: 'Card code' }, { id: 'access_point_uuid', name: 'Access point UUID' },
  { id: 'access_point_name', name: 'Access point name' }, { id: 'from', name: 'From zone' }, { id: 'to', name: 'To zone' },
  { id: 'type', name: 'Type' }, { id: 'reason', name: 'Reason' }
]

export default class AccessExport {
  constructor() {
    this.onDaily()
    this.status_ = new Status()

    this.points_ = []
    this.filterPoints_ = []
    this.point_ = null
    this.filterProps_ = []
    this.filter_ = []
    this.props_ = []
    this.dirs_ = []

    this.delimeter_ = ';'

    this.exporting_ = false
    this.progress_ = 0

    this.staffMap_ = new Map()
    this.sortByName_ = false

    this.stop_ = false
    this.eventsCount_ = 0

    this.format_ = 'CSV'
  }

  oninit() {
    this.stop_ = false
    const from = m.route.param('from')
    const to = m.route.param('to')
    if (from) { this.from_ = DateTime.fromMillis(parseInt(from, 10)) }
    if (to) { this.to_ = DateTime.fromMillis(parseInt(to, 10)) }
    this.countEvents()
  }

  countEvents() {
    AccessEventModel.count(this.from_.toJSDate(), this.to_.toJSDate())
      .then(count => { this.eventsCount_ = count })
      .catch(this.onError.bind(this))
  }

  oncreate() {
    m.mount(document.getElementById('access_export_status'), this.status_)

    AccessPointsFactory.loadAll()
      .then(points => {
        this.points_ = points
        if (points.length) { this.point_ = points[0] }
        return StaffPropertyModel.loadAll()
      })
      .then(props => {
        this.props_ = props.filter(prop => prop.type === 'directory_entry')
        return DirectoryModel.loadAll()
      })
      .then(dirs => { this.dirs_ = dirs })
      .catch(this.onError.bind(this))
  }

  onError(err) {
    if (err.status === 401) { m.route.set('/login', { redirect: `/journal/export/?from=${this.from_.toMillis().toString()}&to=${this.to_.toMillis().toString()}` }); return }
    this.status_.error = `Ошибка при загрузке данных: ${err.message}`
  }

  onremove() {
    this.stop_ = true
    m.mount(document.getElementById('access_export_status'), null)
  }

  async acceptEvent(event) {
    const data = event.json()
    if (this.filterPoints_.length) {
      if (!data.access_point_uuid || !this.filterPoints_.find(point => point.uuid === data.access_point_uuid)) { return false }
    }

    if (this.filter_.length) {
      if (!data.user_uuid) { return false }
      let staff = this.staffMap_.get(data.user_uuid)
      if (!staff) {
        try {
          staff = await StaffModel.load(data.user_uuid)
          this.staffMap_.set(data.user_uuid, staff)
        } catch (err) {
          return false
        }
      }

      for (const item of this.filter_) {
        const value = staff.getProperty(item.prop_name)
        if (!item.prop_values.find(prop => prop === value)) { return false }
      }
    }

    return true
  }

  createHeader() {
    const header = ['#', 'Date/Time', 'Pin code']
    header.push(...FIELDS.map(field => field.name), 'Reason description')

    return `${header.join(this.delimeter_)}\n`
  }

  createEventRow(id, event) {
    const data = event.json()
    const cols = []
    // Number
    cols.push(id)
    // Timestamp
    cols.push(DateTime.fromMillis(data.timestamp).toFormat('"dd.MM.yyyy HH:mm:ss"'))
    // Pin code
    cols.push(data.pin)
    FIELDS.forEach(field => cols.push(data[field.id]))
    // Reason description
    cols.push(event.type)

    return `${cols.join(this.delimeter_)}\n`
  }

  async onExport() {
    try {
      this.exporting_ = true
      let cursor = ''
      const count = await AccessEventModel.count(this.from_.toJSDate(), this.to_.toJSDate())
      let handled = 0
      const accepted = []

      this.progress_ = 1
      do {
        const res = await AccessEventModel.find(this.from_.toJSDate(), this.to_.toJSDate(), cursor)
        cursor = res.cursor
        for (const event of res.events) {
          if (await this.acceptEvent(event)) { accepted.push(event) }
        }
        handled += res.events.length
        this.progress_ = Math.ceil((handled * 100) / count) + 1
        this.progress_ = this.progress_ > 100 ? this.progress_ = 100 : this.progress_
        m.redraw()

        if (this.stop_) { return }
      } while (cursor)

      this.progress_ = 100
      m.redraw()
      if (this.format_ === 'CSV') {
        const rows = ['\uFEFF']
        rows.push(this.createHeader())
        // Sorting
        if (this.sortByName_) {
          accepted.sort((a, b) => {
            if (a.user_name < b.user_name) { return -1 }
            if (a.user_name === b.user_name) { return 0 }
            return 1
          })
        }
        accepted.forEach(event => rows.push(this.createEventRow(rows.length - 1, event)))

        const file = new Blob(rows, { endings: 'native', type: 'binary' })

        // Download
        const url = window.URL.createObjectURL(file)
        const link = document.createElement('a')
        link.href = url
        link.download = `journal_export_${DateTime.local().toFormat('dd.MM.yyyy__HH:mm')}.csv`
        document.body.append(link)
        link.click()
        window.setImmediate(() => {
          document.body.removeChild(link)
          window.URL.revokeObjectURL(url)
        })
      } else {
        const file = new Blob([JSON.stringify(accepted)])

        // Download
        const url = window.URL.createObjectURL(file)
        const link = document.createElement('a')
        link.href = url
        link.download = `journal_export_${DateTime.local().toFormat('dd.MM.yyyy__HH:mm')}.json`
        document.body.append(link)
        link.click()
        window.setImmediate(() => {
          document.body.removeChild(link)
          window.URL.revokeObjectURL(url)
        })
      }
    } catch (err) {
      if (err.status === 401) { m.route.set('/login', { redirect: `/journal/export/?from=${this.from_.toMillis().toString()}&to=${this.to_.toMillis().toString()}` }); return }
      this.progress_ = 0
      this.status_.error = `Ошибка во время экспорта: ${err.message}`
    }
    this.exporting_ = false
  }

  onDaily() {
    this.from_ = DateTime.local().startOf('day')
    this.to_ = DateTime.local().endOf('day')
    this.countEvents()
  }

  onWeekly() {
    this.from_ = DateTime.local().startOf('week')
    this.to_ = DateTime.local().endOf('day')
    this.countEvents()
  }

  onMonthly() {
    this.from_ = DateTime.local().startOf('month')
    this.to_ = DateTime.local().endOf('day')
    this.countEvents()
  }

  onAddPoint() {
    this.filterPoints_.push(this.point_)
    this.points_ = this.points_.filter(point => point.uuid !== this.point_.uuid)
    this.point_ = this.points_.length ? this.points_[0] : null
  }

  onRemovePoint(point) {
    this.filterPoints_ = this.filterPoints_.filter(item => item.uuid !== point.uuid)
    this.points_.unshift(point)
    this.point_ = this.points_[0]
  }

  view() {
    return m('', [
      m('#access_export_status'),
      m('.card.shadow', [
        m('.card-header', m('h4', 'Настройки экспорта')),
        m('form.card-body', { disabled: this.exporting_, onsubmit: event => { event.preventDefault(); this.onExport() } }, [

          m('.card-title', m('h5', `За период (всего событий: ${this.eventsCount_})`)),

          // Period
          m('.form-row.align-items-center', [
            m('.col-sm-6.col-xl-3.order-2.order-xl-1', [
              // From
              m('.input-group.flex-nowrap.mb-1', [
                m('.input-group-prepend', m('span.input-group-text', 'с')),
                m(DateTimeInput, { date_time: this.from_, on_change: dt => { this.from_ = dt; this.countEvents() } })
              ]),
            ]),
            m('.col-sm-6.col-xl-3.order-3.order-xl-2', [
              // To
              m('.input-group.flex-nowrap.mb-1.mr-4', [
                m('.input-group-prepend', m('span.input-group-text', 'по')),
                m(DateTimeInput, { date_time: this.to_, on_change: dt => { this.to_ = dt; this.countEvents() } })
              ]),
            ]),
            m('.col-xl.mb-3.mb-xl-1.order-1.order-xl-3', [
              m('a.mr-2.mb-1', { href: '#', onclick: e => { e.preventDefault(); this.onDaily() } }, 'за день'),
              m('a.mr-2.mb-1', { href: '#', onclick: e => { e.preventDefault(); this.onWeekly() } }, 'за неделю'),
              m('a.mr-2.mb-1', { href: '#', onclick: e => { e.preventDefault(); this.onMonthly() } }, 'за месяц'),
            ])
          ]),

          m('.card-title.mt-2', m('h5', 'Фильтровать по точкам прохода')),

          // Access points filter
          m('ul.list-group.list-group-flush.mb-2', [
            this.filterPoints_.length
              ? this.filterPoints_.map(point => m('li.list-group-item.d-flex.justify-content-between.align-items-center', { key: point.uuid }, [
                point.name,
                m('button.btn.btn-sm.btn-outline-danger', { type: 'button', onclick: this.onRemovePoint.bind(this, point) }, m('i.far.fa-trash-alt'))
              ]))
              : m('li.list-group-item', 'Все точки прохода')
          ]),

          m('.input-group.mb-1', { style: this.points_.length ? '' : 'display: none' }, [
            m('.input-group-prepend', m('button.btn.btn-outline-success', {
              type: 'button',
              onclick: this.onAddPoint.bind(this)
            }, m('i.fas.fa-plus'))),
            m('select.custom-select', {
              value: this.point_ ? this.point_.uuid : '',
              oninput: m.withAttr('value', value => { this.point_ = value ? this.points_.find(point => point.uuid === value) || null : null })
            }, [
              this.points_.map(point => m('option', { key: point.uuid, value: point.uuid, selected: this.point_ && this.point_.uuid === point.uuid }, point.name))
            ])
          ]),

          // Staff filter
          m('.card-title.mt-4', m('h5', 'Фильтровать по персоналу')),
          m('.mb-4', m(StaffFilter, {
            props: this.props_,
            dirs: this.dirs_,
            filter: this.filter_,
            on_error: this.onError.bind(this),
            on_change: filter => { this.filter_ = filter }
          })),

          m('.form-inline', [
            m('select.custom-select.mr-2.mb-2', {
              class: this.format_ === 'CSV' ? 'one' : 'two',
              value: this.format_,
              oninput: m.withAttr('value', value => { this.format_ = value })
            }, [
              m('option', { selected: this.format_ === 'CSV', value: 'CSV' }, 'Формат CSV'),
              m('option', { selected: this.format_ === 'JSON', value: 'JSON' }, 'Формат JSON')]),

            // Delimeter
            this.format_ === 'CSV' ? m('select.custom-select.mr-2.mb-2', {
              value: this.delimeter_,
              oninput: m.withAttr('value', value => { this.delimeter_ = value })
            }, [
              m('option', { value: ';', selected: this.delimeter_ === ';' }, 'разделитель ";"'),
              m('option', { value: ',', selected: this.delimeter_ === ',' }, 'разделитель ","'),
              m('option', { value: '\t', selected: this.delimeter_ === '\t' }, 'разделитель табуляция'),
            ]) : null,

            m('select.custom-select.mr-2.mb-2', {
              value: this.sortByName_,
              oninput: m.withAttr('value', value => { this.sortByName_ = (value === 'true') })
            }, [
              m('option', { value: 'false', selected: !this.sortByName_ }, 'сортировать по времени'),
              m('option', { value: 'true', selected: this.sortByName_ }, 'сортировать по ФИО')
            ]),

            m('button.btn.btn-outline-dark.flex-grow-1.mb-2', { type: 'submit' }, m('i.fas.fa-download'))
          ]),

          this.progress_
            ? m('.progress.mt-4', [
              m('.progress-bar.progress-bar-striped', { role: 'progressbar', style: `width: ${this.progress_}%` }, `${this.progress_} %`)
            ])
            : null
        ]) // form
      ]) // card
    ])
  }
}
