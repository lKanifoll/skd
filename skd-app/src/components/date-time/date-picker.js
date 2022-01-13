import m from 'mithril'
import { DateTime } from 'luxon'
import Localized from '../../models/localiztion'

const loc = new Localized()
const days = [loc.datePickerMon, loc.datePickerThu, loc.datePickerWed, loc.datePickerThu, loc.datePickerFri, loc.datePickerSat, loc.datePickerSun]

export default class DateTimePicker {
  constructor(vnode) {
    this.localized_ = new Localized()
    this.dt_ = vnode.attrs.date_time || DateTime.local()
    this.onSelected_ = vnode.attrs.on_selected_cb || (() => {})
    this.rows_ = []
  }

  oncreate(vnode) {
    this.dt_ = vnode.attrs.date_time || DateTime.local()
    this.onSelected_ = vnode.attrs.on_selected_cb || (() => {})
    this.onNewDate()
  }

  onupdate(vnode) {
    const update = vnode.attrs.date_time
    if (update && (this.dt_.month !== update.month || this.dt_.year !== update.year || this.dt_.day !== update.day)) {
      this.dt_ = vnode.attrs.date_time
      this.onNewDate()
      m.redraw()
    }
  }

  set date_time(dt) {
    this.dt_ = dt
    this.onNewDate()
  }

  onToday() {
    const now = DateTime.local()
    this.dt_ = this.dt_.set({ year: now.year, month: now.month, day: now.day })
    this.onSelected_(this.dt_)
    this.onNewDate()
  }

  onNewDate() {
    this.rows_ = []

    let cursor = this.dt_.startOf('month').startOf('week')
    const stop = this.dt_.endOf('month').endOf('week')
    while (cursor <= stop) {
      const week = []
      for (let i = 1; i <= 7; ++i) {
        week.push(m('td.text-center', {
          timestamp: cursor.toMillis(),
          style: 'cursor: pointer',
          key: `${cursor.toMillis()}`,
          class: (cursor.month === this.dt_.month ? 'font-weight-bold' : '')
                 + (cursor.weekday === 6 || cursor.weekday === 7 ? ' text-danger' : '')
                 + (cursor.day === this.dt_.day && cursor.month === this.dt_.month && cursor.year === this.dt_.year ? ' bg-dark rounded-circle text-white' : '')
                 + (cursor.equals(DateTime.local().startOf('day')) ? ' bg-primary rounded-circle text-white' : ''),
          onclick: event => {
            this.dt_ = DateTime.fromMillis(parseInt(event.target.getAttribute('timestamp'), 10))
            this.onSelected_(this.dt_)
            this.onNewDate()
          }
        }, cursor.day))
        cursor = cursor.plus({ days: 1 })
      }
      this.rows_.push(week)
    }
  }

  view() {
    return m('date_picker', [
      m('.card.border-0.rounded-0', {
        onwheel: event => {
          if (event.deltaY > 0) {
            this.dt_ = this.dt_.plus({ days: 1 })
          } else {
            this.dt_ = this.dt_.minus({ days: 1 })
          }
          event.preventDefault()
          event.stopPropagation()
          this.onSelected_(this.dt_)
          this.onNewDate()
        }
      }, [
        m('.card-header.rounded-0.border-0.text-center.bg-dark.text-white.d-flex.justify-content-between.align-items-center', [
          m('button.btn.btn-dark', {
            type: 'button',
            onclick: () => {
              this.dt_ = this.dt_.minus({ months: 1 })
              this.onSelected_(this.dt_)
              this.onNewDate()
            }
          }, m('i.fa.fa-caret-left')),
          m('h5', this.dt_.setLocale('en').toLocaleString({ month: 'long' }), ` ${this.dt_.year}`),
          m('button.btn.btn-dark', {
            type: 'button',
            onclick: () => {
              this.dt_ = this.dt_.plus({ months: 1 })
              this.onSelected_(this.dt_)
              this.onNewDate()
            }
          }, m('i.fa.fa-caret-right')),
        ]),
        m('.card-body', [
          m('table.table.table-borderless', [
            m('thead', m('tr', days.map(day => m('th', day)))),
            m('tbody', this.rows_.map((row, idx) => m('tr', { key: idx }, row)))
          ])
        ]) // card-body
      ]), // card
      m('button.btn.btn-block.btn-outline-dark', {
        type: 'button',
        onclick: () => this.onToday()
      }, this.localized_.datePickerToday)
    ])
  }
}
