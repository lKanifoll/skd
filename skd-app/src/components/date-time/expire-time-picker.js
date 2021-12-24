import m from 'mithril'
import { DateTime, Interval } from 'luxon'
import Localized from '../../models/localiztion'

export default class TimeIntervalPicker {
  constructor() {
    this.localized_ = new Localized()
    this.interval_ = Interval.after(DateTime.local(), { days: 1 })
    this.years_ = 0
    this.months_ = 0
    this.days_ = 1
    this.disabled = false
    this.onInputCb_ = () => {}
    this.expire_ = Date.now()
  }

  oninit(vnode) {
    const now = Date.now()
    const expire = vnode.attrs.expire || now
    this.expire_ = expire
    this.disabled = vnode.attrs.disabled
    const dt = DateTime.fromMillis(expire).endOf('day')
    const int = expire < now
      ? Interval.fromDateTimes(dt.minus({ hours: 1 }), dt)
      : Interval.fromDateTimes(DateTime.local().endOf('day'), dt)

    this.interval_ = int.isValid ? int : Interval.after(DateTime.local().endOf('day'), { years: 5 })
    this.onInputCb_ = vnode.attrs.on_input_cb || (() => {})

    this.calculateUnits()
  }

  onupdate(vnode) {
    if (vnode.attrs.expire !== this.expire_) {
      this.oninit(vnode)
      m.redraw()
    }
  }

  calculateUnits() {
    this.months_ = 0
    this.days_ = 0

    let next = this.interval_
    this.years_ = Math.floor(this.interval_.length('years'))
    if (this.years_ > 0) { next = next.set({ end: next.end.minus({ years: this.years_ }) }) }
    this.months_ = Math.floor(next.length('months'))
    if (this.months_ > 0) { next = next.set({ end: next.end.minus({ months: this.months_ }) }) }
    this.days_ = Math.floor(next.length('days'))
  }

  onInc(unit) {
    const dt = DateTime.local().endOf('day')
    if (this.interval_.end < dt) {
      this.interval_ = Interval.fromDateTimes(DateTime.local(), dt)
      this.days_ = 0
      if (unit === 'days') { this.onInputCb_(this.interval_.end).toMillis(); return }
    }

    ++this[`${unit}_`]

    const arg = {}
    arg[unit] = 1

    this.interval_ = this.interval_.set({ end: this.interval_.end.plus(arg).endOf('day') })
    this.expire_ = this.interval_.end.toMillis()
    this.onInputCb_(this.expire_)
    this.calculateUnits()
  }

  onDec(unit) {
    if (this[`${unit}_`] > 0) {
      --this[`${unit}_`]

      const arg = {}
      arg[unit] = 1

      this.interval_ = this.interval_.set({ end: this.interval_.end.minus(arg).endOf('day') })
      this.expire_ = this.interval_.end.toMillis()
      this.onInputCb_(this.expire_)
      this.calculateUnits()
    }
  }

  view() {
    return m('.dropdown.flex-grow-1', [
      m('input.form-control', {
        type: 'text',
        'data-toggle': 'dropdown',
        readonly: true,
        class: this.interval_.end < DateTime.local() ? 'text-danger' : '',
        value: `${this.localized_.datePickerIntervalEnd} ${this.interval_.end.setLocale('ru').toLocaleString({ day: 'numeric', month: 'long', year: 'numeric' })}`,
        disabled: this.disabled
      }),
      m('.dropdown-menu.p-2', { onclick: event => event.stopPropagation() }, [
        m('table.table.table-borderless.table-sm', [
          m('tbody', [

            // Years
            m('tr', { onwheel: event => (event.deltaY < 0 ? this.onInc('years') : this.onDec('years')) }, [
              m('td.align-middle.text-left', this.localized_.datePickerYears),
              m('td.align-middle.text-center', [
                m('span.text-dark.mx-2', {
                  role: 'button',
                  style: 'cursor: pointer',
                  onclick: () => this.onDec('years'),
                }, m('i.fa.fa-caret-left')),
                m('span', this.years_),
                m('span.text-dark.mx-2', {
                  role: 'button',
                  style: 'cursor: pointer',
                  onclick: () => this.onInc('years'),
                }, m('i.fa.fa-caret-right')),
              ])
            ]),

            // Months
            m('tr', { onwheel: event => (event.deltaY < 0 ? this.onInc('months') : this.onDec('months')) }, [
              m('td.align-middle.text-left', this.localized_.datePickerMonths),
              m('td.align-middle.text-center', [
                m('span.text-dark.mx-2', {
                  role: 'button',
                  sytle: 'cursor: pointer',
                  onclick: () => this.onDec('months')
                }, m('i.fa.fa-caret-left')),
                m('span', this.months_),
                m('span.text-dark.mx-2', {
                  role: 'button',
                  sytle: 'cursor: pointer',
                  onclick: () => this.onInc('months'),
                }, m('i.fa.fa-caret-right')),
              ])
            ]),

            // Days
            m('tr', { onwheel: event => (event.deltaY < 0 ? this.onInc('days') : this.onDec('days')) }, [
              m('td.align-middle.text-left', this.localized_.datePickerDays),
              m('td.align-middle.text-center', [
                m('span.text-dark.mx-2', {
                  role: 'button',
                  style: 'curosr: pointer',
                  onclick: () => this.onDec('days'),
                }, m('i.fa.fa-caret-left')),
                m('span', this.interval_.end < DateTime.local() ? 0 : this.days_ + 1),
                m('span.text-dark.mx-2', {
                  role: 'button',
                  style: 'curosr: pointer',
                  onclick: () => this.onInc('days'),
                }, m('i.fa.fa-caret-right')),
              ])
            ])
          ]) // tbody
        ]) // table

      ]) // dropdown
    ])
  }
}
