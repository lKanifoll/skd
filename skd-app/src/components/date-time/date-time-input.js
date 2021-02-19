import m from 'mithril'
import { DateTime } from 'luxon'
import { v1 as genUuid } from 'uuid'
import jquery from 'jquery'
import DateTimePicker from './date-time-picker'
import DatePicker from './date-picker'
import TimePicker from './time-picker'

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
    jquery(`#${this.id_}`).on('shown.bs.dropdown', m.redraw)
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

  view(vnode) {
    let DT_from = null
    let DT_to = null
    let alert_class = ''

    if (vnode.attrs.min_date_time) { DT_from = vnode.attrs.min_date_time }
    if (vnode.attrs.max_date_time) { DT_to = vnode.attrs.max_date_time }
    if (DT_from && DT_to && DT_from >= DT_to) { alert_class = '.is-invalid' }

    return m(`dropdown.flex-grow-1#${this.id_}`, [
      m(`input.form-control${alert_class}`, {
        type: 'text',
        value: this.dt_.toFormat(this.format_),
        oninput: event => event.stopPropagation(),
        'data-toggle': 'dropdown',
        readonly: true,
        style: 'width: 100%'
      }),
      m('.dropdown-menu.py-0', { type: 'button', onclick: e => e.stopPropagation() }, [
        m(this.Picker_, {
          date_time: this.dt_,
          on_selected_cb: dt => this.onChange(dt),
          has_limit: vnode.attrs.has_limit,
          min_date_time: DT_from,
          max_date_time: DT_to
        })
      ])
    ]) // dropdown
  }
}
