'use strict'
import m from 'mithril'
import ScheduleModel from '../models/schedule'
import { DateTime } from 'luxon'
import genUuid from 'uuid/v1'

export default class ScheduleCreate {
  constructor() {
    this.schedule_ = new ScheduleModel()
  }

  createWeekRow(date, month) {
    const days = [1, 2, 3, 4, 5, 6, 7]
    return m('tr', [
      days.map(_day => {
        let cls = ''
        if (month !== date.month) {
          cls = 'text-muted width text-center'
        } else {
          if (this.schedule_.calendar[`${date.day}.${date.month}`] === '0') { cls = 'text-danger width text-center font-weight-bold' }
          else { cls = 'text-center font-weight-bold' }
        }
        const ret = m('td', {
          id: genUuid(),
          scope: 'col',
          class: cls,
          style: { cursor: 'pointer' },
          'date-day': `${date.day}.${date.month}`,
          onmouseenter: m.withAttr('id', id => {
            document.getElementById(id).setAttribute('class', `${cls} bg-light`)
          }),
          onmouseleave: m.withAttr('id', id => {
            document.getElementById(id).setAttribute('class', `${cls}`)
          }),
          onclick: month !== date.month ? () => {} : m.withAttr('date-day', (day) => {
            if (this.schedule_.calendar[day] === '0') {
              this.schedule_.calendar[day] = '1'
            } else {
              this.schedule_.calendar[day] = '0'
            }
          })
        }, date.day)
        date = date.plus({ days: 1 })
        return ret
      })
    ])
  }

  createMonth(month) {
    const now = DateTime.local()
    let date = DateTime.local(now.year, month)
    const monthString = date.toLocaleString({ month: 'long' })

    const weeks = []
    date = date.minus({ days: date.weekday - 1 })
    for (;;) {
      weeks.push(this.createWeekRow(date, month))
      date = date.plus({ days: 7 })
      if (date.month > month || date.year > now.year) { break }
    }
    return m('table', { class: 'table table-sm table-borderless w-25' }, [
      m('thead', m('tr', m('th', { colspan: '7' }, monthString))),
      m('tbody', [
        weeks
      ])
    ])
  }

  createCalendar() {
    const months = []
    for (let i = 1; i <= 12; ++i) {
      months.push(this.createMonth(i))
    }

    return m('div', { class: 'container' }, m('div', { class: 'row' }, [
      months.map(month => m('div', { class: 'col-sm' }, month))
    ]))
  }

  view() {
    const years = [DateTime.local().year, DateTime.local().year + 1, DateTime.local().year + 2]

    return m('schedule_create', [
      m('div', [
        m('.form-row.align-items-center', m('.col-auto', [
          m('.btn-group', { role: 'group' }, [
            years.map(year => {
              return m('button.btn.btn-secondary', { type: 'button' }, year)
            })
          ])
        ])),
      ]),
      this.createCalendar()
    ])
  }
}
