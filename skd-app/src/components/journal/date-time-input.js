'use strict'
import m from 'mithril'
import { DateTime } from 'luxon'
import DateTimePicker from '../date-time/date-time-picker'
import DatePicker from '../date-time/date-picker'
import TimePicker from '../date-time/time-picker'
import jquery from 'jquery'
import genUuid from 'uuid/v1'

export default class DateTimeInput {
  constructor() {
    this.dt_ = DateTime.local()
    this.onChange_ = () => {}
    this.Picker_ = DateTimePicker
    this.format_ = 'DDD t'
    this.id_ = genUuid()
  }

  oninit(vnode) {
    this.dt_ = vnode.attrs.date_time instanceof DateTime ? vnode.attrs.date_time : DateTime.local()
    switch (vnode.attrs.mode) {
      case 'date': this.Picker_ = DatePicker; this.format_ = 'DDD'; break
      case 'time': this.Picker_ = TimePicker; this.format_ = 't'; break
      default: this.Picker_ = DateTimePicker; this.format_ = 'DDD t'
    }
    this.onChange_ = vnode.attrs.on_change || (() => {})
  }

  oncreate() {
    jquery('#' + this.id_).on('shown.bs.dropdown', m.redraw)
  }

  onupdate(vnode) {
    const dt = vnode.attrs.date_time instanceof DateTime ? vnode.attrs.date_time : DateTime.local()
    this.onChange_ = vnode.attrs.on_change || (() => {})
    if (!this.dt_.equals(dt)) {
      this.dt_ = dt
      m.redraw()
    }
  }

  onChange(dt) {
    this.dt_ = dt
    this.onChange_(this.dt_)
  }

  view() {
    return m('dropdown.flex-grow-1#' + this.id_, [
      m('input.form-control', {
        type: 'text',
        value: this.dt_.toFormat(this.format_),
        oninput: event => event.stopPropagation(),
        'data-toggle': 'dropdown',
        readonly: true,
        style: 'width: 100%'
      }),
      m('.dropdown-menu.py-0', { type: 'button', onclick: e => e.stopPropagation() }, [
        m(this.Picker_, { date_time: this.dt_, on_selected_cb: dt => this.onChange(dt) })
      ])
    ]) // dropdown
  }
}
