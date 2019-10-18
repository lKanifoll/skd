'use strict'
import m from 'mithril'
import { DateTime, Interval } from 'luxon'

export default class TimeIntervalPicker {
  constructor() {
    this.interval_ = Interval.after(DateTime.local(), { days: 1 })
    this.years_ = 0
    this.months_ = 0
    this.days_ = 1
    this.onInputCb_ = () => {}
  }

  oninit(vnode) {
    const int = vnode.attrs.interval
    this.interval_ = (int && int.isValid) ? int.set({ end: int.end.endOf('day') }) : Interval.after(DateTime.local().endOf('day'), { years: 5 })
    this.onInputCb_ = vnode.attrs.on_input_cb || (() => {})

    this.calculateUnits()
  }

  onupdate(vnode) {
    this.oninit(vnode)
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
    ++this[unit + '_']

    const arg = {}
    arg[unit] = 1

    this.interval_ = this.interval_.set({ end: this.interval_.end.plus(arg).endOf('day') })
    this.onInputCb_(this.interval_)
    this.calculateUnits()
  }

  onDec(unit) {
    if (this[unit + '_'] > 0) {
      --this[unit + '_']

      const arg = {}
      arg[unit] = 1

      this.interval_ = this.interval_.set({ end: this.interval_.end.minus(arg).endOf('day') })
      this.onInputCb_(this.interval_)
      this.calculateUnits()
    }
  }

  view() {
    return m('.dropdown.flex-grow-1', [
      m('input.form-control', {
        type: 'text',
        'data-toggle': 'dropdown',
        readonly: true,
        value: 'До ' + this.interval_.end.setLocale('ru').toLocaleString({ day: 'numeric', month: 'long', year: 'numeric' })
      }),
      m('.dropdown-menu.p-2', { onclick: event => event.stopPropagation() }, [
        m('table.table.table-borderless.table-sm', [
          m('tbody', [

            // Years
            m('tr', { onwheel: event => event.deltaY > 0 ? this.onInc('years') : this.onDec('years') }, [
              m('td.align-middle.text-left', 'Лет'),
              m('td.align-middle.text-center', [
                m('button.btn.btn-link.text-dark', {
                  type: 'button',
                  onclick: () => this.onDec('years'),
                }, m('i.fa.fa-caret-left')),
                m('span', this.years_),
                m('button.btn.btn-link.text-dark', {
                  type: 'button',
                  onclick: () => this.onInc('years'),
                }, m('i.fa.fa-caret-right')),
              ])
            ]),

            // Months
            m('tr', { onwheel: event => event.deltaY > 0 ? this.onInc('months') : this.onDec('months') }, [
              m('td.align-middle.text-left', 'Месяцев'),
              m('td.align-middle.text-center', [
                m('button.btn.btn-link.text-dark', {
                  type: 'button',
                  onclick: () => this.onDec('months')
                }, m('i.fa.fa-caret-left')),
                m('span', this.months_),
                m('button.btn.btn-link.text-dark', {
                  type: 'button',
                  onclick: () => this.onInc('months'),
                }, m('i.fa.fa-caret-right')),
              ])
            ]),

            // Days
            m('tr', { onwheel: event => event.deltaY > 0 ? this.onInc('days') : this.onDec('days') }, [
              m('td.align-middle.text-left', 'Дней'),
              m('td.align-middle.text-center', [
                m('button.btn.btn-link.text-dark', {
                  type: 'button',
                  onclick: () => this.onDec('days'),
                }, m('i.fa.fa-caret-left')),
                m('span', this.days_ + 1),
                m('button.btn.btn-link.text-dark', {
                  type: 'button',
                  onclick: () => this.onInc('days'),
                }, m('i.fa.fa-caret-right')),
              ])
            ])
          ])
        ])
      ])
    ])
  }
}
