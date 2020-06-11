'use strict'
import m from 'mithril'
import DatePicker from './date-picker'
import TimePicker from './time-picker'
import { DateTime } from 'luxon'

export default class DateTimePicker {
  constructor(vnode) {
    this.dt_ = vnode.attrs.date_time || DateTime.local()
    this.onSelected_ = vnode.attrs.on_selected_cb || (() => {})
    this.mode_ = 'date'
    this.inputMode_ = vnode.attrs.input_mode || 'date_time'
  }
  
  oncreate(vnode) {
    this.dt_ = vnode.attrs.date_time || DateTime.local()
    this.inputMode_ = vnode.attrs.input_mode || 'date_time'
    this.onSelected_ = vnode.attrs.on_selected_cb || (() => {})
  }

  set date_time(dt) {
    this.dt_ = dt
    this.mode_ = 'date'
  }

  onDateSelected(dt) {
    this.dt_ = this.dt_.set({ year: dt.year, month: dt.month, day: dt.day })
    this.onSelected_(this.dt_);
  }

  onTimeSelected(dt) {
    this.dt_ = this.dt_.set({ hour: dt.hour, minute: dt.minute, second: dt.second, millisecond: dt.millisecond })
    this.onSelected_(this.dt_);
  }

  view() {
    return m('date_time_picker', [
      m('.card.rounded-0.border-0', [
        this.inputMode_ === 'date_time' ? 
        m('.card-header.rounded-0.border-0.bg-dark.px-0.py-0', [
          m('.btn-group.d-flex.justify-content-stretch.align-items-stretch', { role: 'group' }, [
            m('button.btn.btn-dark.btn-link.text-white.py-2', { type: 'button', onclick: () => { this.mode_ = 'date' } }, 'Дата'),
            m('button.btn.btn-dark.btn-link.text-white.py-2', { type: 'button', onclick: () => { this.mode_ = 'time' } }, 'Время')
          ])
        ]) : '',
        m('.card-body.py-0.px-0', [
          this.inputMode_ === 'date_time' ?
            this.mode_ === 'date' ?
              m(DatePicker, { date_time: this.dt_, on_selected_cb: dt => { this.onDateSelected(dt) } }) :
              m(TimePicker, { date_time: this.dt_, on_selected_cb: dt => { this.onTimeSelected(dt) } }) :
            this.inputMode_ == 'onlyDate' ?
               m(DatePicker, { date_time: this.dt_, on_selected_cb: dt => { this.onDateSelected(dt) } }) :
               m(TimePicker, { date_time: this.dt_, on_selected_cb: dt => { this.onTimeSelected(dt) } })
        ])
      ])
    ])
  }
}
