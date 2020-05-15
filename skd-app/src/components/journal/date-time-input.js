'use strict'
import m from 'mithril'
import { DateTime } from 'luxon'
import DateTimePicker from '../date-time/date-time-picker'

export default class DateTimeInput {
  constructor() {
    this.dt_ = DateTime.local()
    this.onChange_ = () => {}
  }

  oninit(vnode) {
    this.dt_ = vnode.attrs.date_time instanceof DateTime ? vnode.attrs.date_time : DateTime.local()
    this.onChange_ = vnode.attrs.on_change || (() => {})
  }

  onupdate(vnode) {
    // console.log('=============')
    // console.log('update ' + vnode.attrs.date_time)
    // console.log(this.dt_)
    const dt = vnode.attrs.date_time instanceof DateTime ? vnode.attrs.date_time : DateTime.local()
    // console.log(dt)
    // console.log('this.dt_.equals(dt) => '+this.dt_.equals(dt))
    // console.log('=============')
    this.onChange_ = vnode.attrs.on_change || (() => {})
    if (!this.dt_.equals(dt)) {
      this.dt_ = dt
      m.redraw()
    }
  }

  onChange(dt) {
    console.log('onChange '+dt)
    this.dt_ = dt
    this.onChange_(this.dt_)
  }

  view() {
    return m('dropdown.flex-grow-1', [
      m('input.form-control', {
        type: 'text',
        value: this.dt_.toFormat('DDD t'),
        oninput: event => event.stopPropagation(),
        'data-toggle': 'dropdown',
        readonly: true,
        style: 'width: 100%'
      }),
      m('.dropdown-menu.py-0', { type: 'button', onclick: e => e.stopPropagation() }, [
        m(DateTimePicker, { date_time: this.dt_, on_selected_cb: dt => this.onChange(dt) })
      ])
    ]) // dropdown
  }
}
