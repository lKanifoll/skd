import m from 'mithril'
import { DateTime } from 'luxon'
import genUuid from 'uuid/v1'
import Localized from '../../models/localiztion'

export default class TimePicker {
  constructor(vnode) {
    this.localized_ = new Localized()
    const localDay = DateTime.local().day

    this.dt_ = (vnode.attrs.date_time.set({ day: localDay }) || DateTime.local()).set({ second: 0, millisecond: 0 })
    this.dt_.set({ day: localDay })
    this.hasLimit_ = (vnode.attrs.has_limit || false)
    this.timeMin_ = (vnode.attrs.min_date_time || this.dt_.startOf('day'))
    this.timeMax_ = (vnode.attrs.max_date_time || this.dt_.plus({ days: 1 }).startOf('day'))
    this.onSelected_ = vnode.attrs.on_selected_cb || (() => {})
    this.id_ = genUuid()
    this.mode_ = 'hours'

    this.warningString_ = ''
  }

  set date_time(dt) {
    this.dt_ = dt
  }

  oncreate(vnode) {
    const localDay = DateTime.local().day

    this.dt_ = (vnode.attrs.date_time || DateTime.local()).set({ second: 0, millisecond: 0 })
    this.dt_.set({ day: localDay })
    this.hasLimit_ = (vnode.attrs.has_limit || false)
    this.timeMin_ = (vnode.attrs.min_date_time || this.dt_.startOf('day'))
    this.timeMax_ = (vnode.attrs.max_date_time || this.dt_.plus({ days: 1 }).startOf('day'))
    this.onSelected_ = vnode.attrs.on_selected_cb || (() => {})

    this.setHoursMode()
  }

  onupdate(vnode) {
    if (!this.dt_.equals(vnode.attrs.date_time)) {
      this.dt_ = vnode.attrs.date_time
    }
    if (vnode.attrs.min_date_time && !this.timeMin_.equals(vnode.attrs.min_date_time)) {
      this.timeMin_ = vnode.attrs.min_date_time
    }
    if (vnode.attrs.max_date_time && !this.timeMax_.equals(vnode.attrs.max_date_time)) {
      this.timeMax_ = vnode.attrs.max_date_time
    }
  }

  controlHasLimitMinute(minute) {
    return (
      !this.hasLimit_
      || (!!this.hasLimit_
        && ((this.timeMin_.hour === this.dt_.hour && this.timeMin_.minute < minute) || this.timeMin_.hour < this.dt_.hour)
        && ((this.timeMax_.hour === this.dt_.hour && this.timeMax_.minute > minute) || this.timeMax_.hour > this.dt_.hour || this.timeMax_.hour === 0))
      || (!!this.hasLimit_ && this.dt_.hour === 0 && minute === 0)
    )
  }

  setMinutesMode() {
    this.mode_ = 'minutes'
    const clock = document.getElementById(`clock_${this.id_}`)
    m.mount(clock, null)
    m.mount(clock, {
      oncreate: () => { this.drawMinutePointer() },
      onupdate: () => { this.drawMinutePointer() },
      view: () => {
        const minutes = []
        const offset = clock.offsetWidth / 2 - 20
        const arch = 360 / 12
        const radius = 140
        for (let i = 0; i < 12; ++i) {
          const minute = i * 5
          const disMinut = this.controlHasLimitMinute(minute)
          const x = Math.cos((arch * i * Math.PI) / 180 - Math.PI / 2) * radius + offset
          const y = Math.sin((arch * i * Math.PI) / 180 - Math.PI / 2) * radius + offset

          let cls = 'bg-light text-secondary'
          if (disMinut) {
            cls = this.dt_.minute === minute ? 'bg-dark text-light' : 'bg-light text-dark'
          }

          minutes.push(m('.clock-hour.d-flex.align-items-center.justify-content-center.font-weight-bold', {
            style: `left: ${x}px; top: ${y}px`,
            class: cls,
            onclick: () => {
              if (disMinut) {
                this.dt_ = this.dt_.set({ minute })
                this.onSelected_(this.dt_)
                this.setHoursMode()
                this.warningString_ = ''
              } else {
                this.warningString_ = this.localized_.datePickerIntervalInvalidFeedback
              }
            }
          }, minute))
        }

        return [m(`canvas#canvas_minute_${this.id_}`, { width: 320, height: 320 }), minutes]
      }
    })
  }

  drawHourPointer() {
    const arch = 360 / 12
    let radius = 90
    if (this.dt_.hour > 12) { radius = 140 }
    const hour = this.dt_.hour
    const x = Math.cos((arch * hour * Math.PI) / 180 - Math.PI / 2) * radius + 320 / 2
    const y = Math.sin((arch * hour * Math.PI) / 180 - Math.PI / 2) * radius + 320 / 2
    this.drawLine(`canvas_hour_${this.id_}`, x, y)
  }

  drawMinutePointer() {
    const arch = 360 / 12
    const radius = 140
    const minute = this.dt_.minute / 5
    const x = Math.cos((arch * minute * Math.PI) / 180 - Math.PI / 2) * radius + 320 / 2
    const y = Math.sin((arch * minute * Math.PI) / 180 - Math.PI / 2) * radius + 320 / 2
    this.drawLine(`canvas_minute_${this.id_}`, x, y)
  }

  drawLine(id, x, y) {
    const canvas = document.getElementById(id)
    if (!canvas) { return }
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(320 / 2, 320 / 2)
    ctx.lineTo(x, y)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x, y, 10, 0, 2 * Math.PI)
    ctx.fill()
  }

  controlHasLimitHour(hour) {
    const maxHour = this.timeMax_.hour === 0 ? 24 : this.timeMax_.hour
    return (!this.hasLimit_
            || (!!this.hasLimit_
              && ((this.timeMin_.hour < hour) || (this.timeMin_.hour === hour && this.timeMin_.minute <= 59) || hour === '00')
              && ((maxHour > hour) || (maxHour === hour && this.timeMax_.minute > 0) || hour === 0)))
  }

  setHoursMode() {
    this.mode_ = 'hours'
    const clock = document.getElementById(`clock_${this.id_}`)
    m.mount(clock, null)
    m.mount(clock, {
      oncreate: () => { this.drawHourPointer() },
      onupdate: () => { this.drawHourPointer() },
      view: () => {
        const hours = []
        const offset = clock.offsetWidth / 2 - 20
        const arch = 360 / 12
        let radius = 90

        for (let i = 0; i < 12; ++i) {
          const hour = i + 1
          const disHour = this.controlHasLimitHour(hour)
          const x = Math.cos((arch * i * Math.PI) / 180 - Math.PI / 3) * radius + offset
          const y = Math.sin((arch * i * Math.PI) / 180 - Math.PI / 3) * radius + offset

          let cls = 'bg-light text-secondary'
          if (disHour) {
            cls = this.dt_.hour === hour ? 'bg-dark text-light' : 'bg-light text-dark'
          }

          hours.push(m('.clock-hour.d-flex.align-items-center.justify-content-center.font-weight-bold', {
            style: `left: ${x}px; top: ${y}px`,
            class: cls,
            onclick: () => {
              if (disHour) {
                this.dt_ = this.dt_.set({ hour })
                this.onSelected_(this.dt_)
                this.setMinutesMode()
                this.warningString_ = ''
              } else {
                this.warningString_ = this.localized_.datePickerIntervalInvalidFeedback
              }
            }
          }, hour))
        }

        radius = 140
        for (let i = 0; i < 12; ++i) {
          const hour = i !== 11 ? i + 13 : '00'
          const disHour = this.controlHasLimitHour(hour)
          const x = Math.cos((arch * i * Math.PI) / 180 - Math.PI / 3) * radius + offset
          const y = Math.sin((arch * i * Math.PI) / 180 - Math.PI / 3) * radius + offset

          let cls = 'bg-light text-secondary'
          if (disHour) {
            cls = (this.dt_.hour === hour || (this.dt_.hour === 0 && hour === '00')) ? 'bg-dark text-light' : 'bg-light text-dark'
          }

          hours.push(m('.clock-hour.d-flex.align-items-center.justify-content-center.font-weight-bold', {
            style: `left: ${x}px; top: ${y}px`,
            class: cls,
            onclick: () => {
              if (disHour || (hour === '00' && this.timeMax_.toMillis() === this.dt_.endOf('day').toMillis())) {
                this.dt_ = this.dt_.set({ hour })
                this.onSelected_(this.dt_)
                this.setMinutesMode()
                this.warningString_ = ''
              } else {
                this.warningString_ = this.localized_.datePickerIntervalInvalidFeedback
              }
            }
          }, hour))
        }

        return [m(`canvas#canvas_hour_${this.id_}`, { width: 320, height: 320 }), hours]
      }
    })
  }

  onNow() {
    const now = DateTime.local()
    this.dt_ = this.dt_.set({ hour: now.hour, minute: now.minute })
    this.onSelected_(this.dt_)
  }

  diffMinLimit(unitTime) {
    const minValStep = (this.timeMin_.diff(DateTime.local().startOf('day')).milliseconds === 0) ? 0 : 1

    return this.dt_.diff(this.timeMin_, unitTime)[unitTime] >= (0 + minValStep)
  }

  diffMaxLimit(unitTime) {
    const minValStep = (DateTime.local().plus({ day: 1 }).startOf('day').diff(this.timeMax_).milliseconds === 0) ? 0 : 1

    return this.timeMax_.diff(this.dt_, unitTime)[unitTime] > (0 + minValStep)
  }

  view() {
    return m('time_picker', [
      m('.card.text-white.border-0', {
        onwheel: event => {
          if (event.deltaY > 0) {
            if (this.mode_ === 'hours') {
              if (this.diffMaxLimit('hours')) { this.dt_ = this.dt_.plus({ hours: 1 }) }
            } else if (this.diffMaxLimit('minutes')) {
              this.dt_ = this.dt_.plus({ minutes: 1 })
            }
          } else if (this.mode_ === 'hours') {
            if (this.diffMinLimit('hours')) { this.dt_ = this.dt_.minus({ hours: 1 }) }
          } else if (this.diffMinLimit('minutes')) {
            this.dt_ = this.dt_.minus({ minutes: 1 })
          }
          event.preventDefault()
          event.stopPropagation()
          this.onSelected_(this.dt_)
        }
      }, [
        m('.card-header.rounded-0.border-0.bg-dark.text-center.d-flex.justify-content-between.align-items-center', [
          m('button.btn.btn-dark', {
            type: 'button',
            onclick: () => {
              const newDt = this.dt_.minus({ minutes: 1 })
              this.dt_ = newDt.diff(this.timeMin_) > 0 ? newDt : this.dt_
              this.onSelected_(this.dt_)
            }
          }, m('i.fa.fa-caret-left')),
          m('h5', {
            style: 'cursor: pointer',
            onclick: () => {
              if (this.mode_ === 'hours') { this.setMinutesMode() } else { this.setHoursMode() }
            }
          }, this.dt_.toLocaleString({ hour: 'numeric', minute: 'numeric' })),
          m('button.btn.btn-dark', {
            type: 'button',
            onclick: () => {
              const newDt = this.dt_.plus({ minutes: 1 })
              this.dt_ = this.timeMax_.diff(newDt) > 0 ? newDt : this.dt_
              this.onSelected_(this.dt_)
            }
          }, m('i.fa.fa-caret-right')),
        ]),
        m('.card-body', [
          m(`.clock#clock_${this.id_}`),
          m('.row', m('.col-12', m('p.mb-0.text-center.text-danger', this.warningString_)))
        ]),
        m('.card-body', [
          m('button.btn.btn-block.btn-outline-dark', {
            type: 'button',
            onclick: () => this.onNow()
          }, this.localized_.datePickerButtonNow)
        ]),
      ])
    ])
  }
}
