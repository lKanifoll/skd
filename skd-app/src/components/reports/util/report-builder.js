import m from 'mithril'
import { Duration } from 'luxon'
import Localized from '../../../models/localiztion'

export default class ReportBuilder {
  constructor(from, to, staff) {
    this.localized_ = new Localized()
    this.from_ = from
    this.to_ = to
    this.staffArray_ = staff
  }

  build(start, end, addProps = null) {
    const report = []

    while (start < end) {
      const ctx = this.staffArray_[start++]
      report.push(m('.tt-report-table', [
        m('.staff-col', [
          ctx.employee.full_name,
          addProps ? [
            m('.w-100'),
            m('span.d-inline-block.bg-secondary.text-white.rounded-pill.px-2.font-size-13', ctx.employee.data_[addProps])
          ] : null
        ]),
        m('.calendar-grid', this.createMonths(ctx.track))
      ]))
    }

    return report
  }

  total(dt, track) {
    let sum = Duration.fromObject({ milliseconds: 0 })
    let cursor = dt.startOf('month') > this.from_.startOf('month') ? dt.startOf('month') : this.from_.startOf('month')
    const end = dt.endOf('month') < this.to_.endOf('month') ? dt.endOf('month') : this.to_.endOf('month')

    while (cursor <= end) {
      if (track[cursor.toFormat('dd.MM.yyyy')]) {
        sum = sum.plus(track[cursor.toFormat('dd.MM.yyyy')].last.diff(track[cursor.toFormat('dd.MM.yyyy')].first))
      }
      cursor = cursor.plus({ day: 1 })
    }

    sum = sum.shiftTo('hours', 'minutes', 'seconds')
    return m('span', { style: 'font-size: .8rem' }, `${this.localized_.reportTotalWorkTime} ${sum.hours}:${sum.minutes}`)
  }

  createWeek(dt, month, track) {
    const days = []

    for (let i = 0; i < 7; ++i) {
      if (month === dt.month && this.from_ <= dt && dt <= this.to_) {
        const data = track[dt.toFormat('dd.MM.yyyy')]
        let duration = ['0', '00'], first, last
        if (data) {
          duration = data.last.diff(data.first).toFormat('h:mm').split(':')
          first = data.first.toFormat('HH:mm').split(':')
          last = data.last.toFormat('HH:mm').split(':')
        }

        days.push(m('.day-info', { class: dt.weekday === 7 ? 'sunday' : '' }, [
          m('.day-info-center', [
            m('.span.day-num', { class: data && data.have_violations ? 'text-danger' : '' }, dt.toFormat('dd')),
            m('.span.result-time', { class: data && data.length_violation ? 'text-danger' : '' }, m('span.hh', duration[0]), m('span.mm', duration[1]))
          ]),
          m('.day-info-bottom', [
            first
              ? [
                m('span', { class: data && data.start_violation ? 'text-danger' : '' }, m('sapn.hh', first[0]), m('span.mm', first[1])),
                m('span', '-'),
                m('span', { class: data && data.end_violation ? 'text-danger' : '' }, m('sapn.hh', last[0]), m('span.mm', last[1]))
              ]
              : [
                m('span', ''),
                m('span', m.trust('&nbsp;')),
                m('span', '')
              ]
          ])
        ]))
      } else {
        days.push(m('.day-info.empty', { id: dt.toFormat('dd.MM.yyy'), class: dt.weekday === 7 ? 'sunday' : '' }))
      }

      dt = dt.plus({ days: 1 })
    }

    return m('.week-block', days)
  }

  createMonth(dt, track) {
    const month = dt.month
    const end = dt.endOf('month')
    const weeks = []

    dt = dt.startOf('week')
    while (dt <= end && dt <= this.to_) {
      weeks.push(this.createWeek(dt, month, track))
      dt = dt.plus({ days: 7 })
    }

    return weeks
  }

  createMonths(track) {
    let cursor = this.from_.startOf('day')
    const end = this.to_.endOf('month')

    const months = []

    while (cursor <= end) {
      months.push(m('.month', [
        m('.month-grid', this.createMonth(cursor, track)),
        m('.statistic-col', [
          m('.month-title', cursor.monthLong),
          m('.total-val', this.total(cursor, track))
        ])
      ]))
      if (cursor !== cursor.startOf('month')) cursor = cursor.startOf('month')
      cursor = cursor.plus({ months: 1 })
    }

    return months
  }
}
