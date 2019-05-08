'use strict'
import m from 'mithril'
import { DateTime } from 'luxon'
import genUuid from 'uuid/v1'

export default class TimePicker {
  constructor(vnode) {
    this.dt_ = vnode.attrs.date_time || DateTime.local()
    this.onSelected_ = vnode.attrs.on_selected_cb || (() => {})
    this.id_ = genUuid()
  }

  set date_time(dt) {
    this.dt_ = dt
  }

  oncreate(vnode) {
    this.dt_ = vnode.attrs.date_time || DateTime.local()
    this.onSelected_ = vnode.attrs.on_selected_cb || (() => {})

    const clock = document.getElementById(`clock_${this.id_}`)
    m.mount(clock, null),
    m.mount(clock, {
      view: () => {
        const hours = []
        const offset = clock.offsetWidth/2 - 20
        const arch = 360/12
        let radius = 90
        for (let i = 0; i < 12; ++i) {
          const hour = i + 1
          const x = Math.cos(arch*i*Math.PI/180 - Math.PI/3)*radius + offset
          const y = Math.sin(arch*i*Math.PI/180 - Math.PI/3)*radius + offset
          hours.push(m('.clock-hour.d-flex.align-items-center.justify-content-center.font-weight-bold', {
            style: `left: ${x}px; top: ${y}px`,
            class: this.dt_.hour == hour ? 'bg-dark text-light' : 'bg-light text-dark',
            onclick: () => {
              this.dt_ = this.dt_.set({ hour: hour })
              this.onSelected_(this.dt_)
            }
          }, hour))
        }

        radius = 140
        for (let i = 0; i < 12; ++i) {
          const hour = i !== 11 ? i + 13 : '00'
          const x = Math.cos(arch*i*Math.PI/180 - Math.PI/3)*radius + offset
          const y = Math.sin(arch*i*Math.PI/180 - Math.PI/3)*radius + offset
          hours.push(m('.clock-hour.d-flex.align-items-center.justify-content-center.font-weight-bold', {
            style: `left: ${x}px; top: ${y}px`,
            class: this.dt_.hour == hour ? 'bg-dark text-light' : 'bg-light text-dark',
            onclick: () => {
              this.dt_ = this.dt_.set({ hour: hour })
              this.onSelected_(this.dt_)
            }
          }, hour))
        }

        return hours
      }
    })
  }

  view() {
    return m('time_picker', [
      m('.card.text-white.border-0', [
        m('.card-header.rounded-0.border-0.bg-dark.text-center', m('h5', this.dt_.toLocaleString({ hour: 'numeric', minute: 'numeric' }))),
        m('.card-body.d-flex.justify-content-center', m(`.clock#clock_${this.id_}`))
      ])
    ])
  }
}
