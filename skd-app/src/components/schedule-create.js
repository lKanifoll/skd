'use strict'
import m from 'mithril'
import ScheduleModel from '../models/schedule'
import { DateTime } from 'luxon'

export default class ScheduleCreate {
  constructor() {
    this.schedule_ = new ScheduleModel()
  }

  createWeekRow(date) {
    const days = [1, 2, 3, 4, 5, 6, 7]
    return m('tr', [
      days.map(_day => {
        const ret = m('td', { scope: 'col' }, date.day)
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
    for (let i = 0; i < 5; ++i) {
      weeks.push(this.createWeekRow(date))
      date = date.plus({ days: 7 })
    }
    return m('table', { class: 'table table-sm table-borderless' }, [
      m('thead', m('tr', m('th', { colspan: '7' }, monthString))),
      m('tbody', [
        weeks
      ])
    ])
  }

  createCalendar() {
    const months = []
    for (let i = 1; i < 12; ++i) {
      months.push(this.createMonth(i))
    }

    return m('div', { class: 'container' }, m('div', { class: 'row' }, [
      months.map(month => m('div', { class: 'col' }, month))
    ]))
  }

  view() {
    return m('schedule_create', [
      this.createCalendar()
    ])
  }
}
