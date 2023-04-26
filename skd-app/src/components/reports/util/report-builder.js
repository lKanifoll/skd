import m from 'mithril'
import { Duration } from 'luxon'

export default class ReportBuilder {
  constructor(from, to, staff, staffGrouped, lunchBreakMode, lunchBreakLength, countTimeMode, dayLength, lunchCalcDayEnd) {
    this.from_ = from
    this.to_ = to
    this.staffArray_ = staff
    this.staffGrouped_ = staffGrouped || {}
    this.modalDialog_ = null
    this.lunchBreakMode_ = lunchBreakMode || false
    this.lunchBreakLength_ = lunchBreakLength || ''
    this.countTimeMode_ = countTimeMode || false
    this.dayLength_ = lunchCalcDayEnd || lunchBreakMode
      ? dayLength.plus({ minutes: lunchBreakLength })
      : dayLength
  }

  build(start, end, addProps = [], isGrouped = false, groupBy) {
    const report = []
    let groupName = null
    let group = []
    if (isGrouped) {
      while (start < end) {
        const ctx = this.staffGrouped_[start++]
        if (groupName) {
          if (groupName.findIndex(item => item === ctx.employee.data_[groupBy]) === -1) {
            report.push(
              m('details', { open: 'open' }, [
                m('summary', groupName[groupName.length - 1]),
                group.map((ctxItem) => m('.tt-report-table', [
                  m('.staff-col', [
                    ctxItem.employee.full_name,
                    addProps ? [
                      m('.w-100'),
                      addProps.map((item) => {
                        if (ctxItem.employee.data_[item.value]) {
                          return m('span.d-inline-block.bg-info.text-white.rounded-pill.px-2.font-size-13.mr-2.mb-2', ctxItem.employee.data_[item.value])
                        }
                        return null
                      })
                    ] : null
                  ]),
                  m('.calendar-grid', this.createNameOfWeekDay(), this.createMonths(ctxItem.track))
                ]))
              ])
            )
            groupName.push(ctx.employee.data_[groupBy])
            group = []
            group.push(ctx)
          } else {
            group.push(ctx)
          }
        } else {
          groupName = []
          groupName.push(ctx.employee.data_[groupBy])
          group.push(ctx)
        }
      }
      report.push(
        m('details', { open: 'open' }, [
          m('summary', groupName[groupName.length - 1]),
          group.map((ctxItem) => m('.tt-report-table', [
            m('.staff-col', [
              ctxItem.employee.full_name,
              addProps ? [
                m('.w-100'),
                addProps.map((item) => {
                  if (ctxItem.employee.data_[item.value]) {
                    return m('span.d-inline-block.bg-info.text-white.rounded-pill.px-2.font-size-13.mr-2.mb-2', ctxItem.employee.data_[item.value])
                  }
                  return null
                })
              ] : null
            ]),
            m('.calendar-grid', this.createNameOfWeekDay(), this.createMonths(ctxItem.track))
          ]))
        ])
      )
    } else {
      while (start < end) {
        const ctx = this.staffArray_[start++]
        report.push(m('.tt-report-table', [
          m('.staff-col', [
            ctx.employee.full_name,
            addProps ? [
              m('.w-100'),
              addProps.map((item) => {
                if (ctx.employee.data_[item.value]) {
                  return m('span.d-inline-block.bg-info.text-white.rounded-pill.px-2.font-size-13.mr-2.mb-2', ctx.employee.data_[item.value])
                }
                return null
              })
            ] : null
          ]),
          m('.calendar-grid', this.createNameOfWeekDay(), this.createMonths(ctx.track))
        ]))
      }
    }
    return report
  }

  total(dt, track) {
    let sum = Duration.fromObject({ milliseconds: 0 })
    let overwork = Duration.fromObject({ milliseconds: 0 })
    let underwork = Duration.fromObject({ milliseconds: 0 })
    let cursor = dt.startOf('month') > this.from_.startOf('month') ? dt.startOf('month') : this.from_.startOf('month')
    const end = dt.endOf('month') < this.to_.endOf('month') ? dt.endOf('month') : this.to_.endOf('month')

    while (cursor <= end) {
      let temp = Duration.fromObject({ milliseconds: 0 })
      let diff = Duration.fromObject({ milliseconds: 0 })
      if (track[cursor.toFormat('dd.MM.yyyy')]) {
        if (this.countTimeMode_) {
          if (track[cursor.toFormat('dd.MM.yyyy')].durationWithPairs) {
            sum = sum.plus(track[cursor.toFormat('dd.MM.yyyy')].durationWithPairs)
            temp = track[cursor.toFormat('dd.MM.yyyy')].durationWithPairs
            diff = this.dayLength_.minus(track[cursor.toFormat('dd.MM.yyyy')].durationWithPairs)
          }
        } else {
          sum = sum.plus(track[cursor.toFormat('dd.MM.yyyy')].last.diff(track[cursor.toFormat('dd.MM.yyyy')].first))
          temp = track[cursor.toFormat('dd.MM.yyyy')].last.diff(track[cursor.toFormat('dd.MM.yyyy')].first)
          diff = this.dayLength_.minus(track[cursor.toFormat('dd.MM.yyyy')].last.diff(track[cursor.toFormat('dd.MM.yyyy')].first))
        }
        if (this.lunchBreakMode_) {
          const temp1 = temp.toFormat('mm')
          if (parseInt(temp1, 10) > parseInt(this.lunchBreakLength_, 10)) {
            sum = sum.minus({ minutes: this.lunchBreakLength_ })
          } else {
            sum = sum.minus(temp)
          }
          // if (diff < 0) {
          //   overwork = overwork.plus({ minutes: this.lunchBreakLength_ })
          // } else {
          //   underwork = underwork.plus({ minutes: this.lunchBreakLength_ })
          // }
        }
        if (diff < 0) { overwork = overwork.plus(diff) } else {
          underwork = underwork.plus(diff)
        }
      }
      cursor = cursor.plus({ day: 1 })
    }

    sum = sum.shiftTo('hours', 'minutes', 'seconds')
    overwork = overwork.shiftTo('hours', 'minutes', 'seconds')
    underwork = underwork.shiftTo('hours', 'minutes', 'seconds')
    return m('div', [m('div', { style: 'font-size: .8rem' }, `рабочее время ${sum.toFormat('hh:mm')}`),
      m('div', { style: 'font-size: .8rem' }, `переработка ${overwork.toFormat('hh:mm').replaceAll('-', '')}`),
      m('div', { style: 'font-size: .8rem' }, `недоработка ${underwork.toFormat('hh:mm').replaceAll('-', '')}`)])
  }

  createWeek(dt, month, track) {
    const days = []

    for (let i = 0; i < 7; ++i) {
      if (month === dt.month && this.from_ <= dt && dt <= this.to_) {
        const data = track[dt.toFormat('dd.MM.yyyy')]
        let duration = ['0', '00'], first, last
        let popoverText = ''
        let isWithoutPair = false
        const pairs = []
        if (data) {
          if (this.countTimeMode_) {
            duration = data.durationWithPairs
          } else {
            duration = data.last.diff(data.first)
          }
          if (this.lunchBreakMode_ && duration) {
            duration = duration.minus({ minutes: this.lunchBreakLength_ })
          }
          if (duration) {
            duration = duration.toFormat('h:mm').split(':')
          } else {
            duration = ['0', '00']
          }
          first = data.first.toFormat('HH:mm').split(':')
          last = data.last.toFormat('HH:mm').split(':')
          isWithoutPair = data.isWithoutPair
          for (const item in data.pairsPassages) {
            pairs.push({
              enter: data.pairsPassages[item].enterance ? data.pairsPassages[item].enterance.time.toFormat('HH:mm') : '??:??',
              exit: data.pairsPassages[item].exit ? data.pairsPassages[item].exit.time.toFormat('HH:mm') : '??:??',
              duration: data.pairsPassages[item].lengthPair ? data.pairsPassages[item].lengthPair.toFormat('h:mm') : '??:??'
            })
            popoverText += `<span class="${pairs[item].duration === '??:??' ? 'text-danger' : ''}">${pairs[item].enter} - ${pairs[item].exit} = ${pairs[item].duration}</span><br>`
          }
        }

        days.push(m('.day-info', { class: dt.weekday === 7 ? 'sunday' : '' }, [
          m('.day-info-center', [
            m('.span.day-num', dt.toFormat('dd')),
            // eslint-disable-next-line eqeqeq
            duration[0] !== 0 && duration[1] != '00'
              ? [m('.span.result-time', { class: ((data && data.length_violation) || (data.hasViolationsWithPairs && this.countTimeMode_)) ? 'text-danger' : '' }, m('span.hh', duration[0] >= 0 && duration[1] >= 0 ? `${duration[0]}:${duration[1]}` : '0:00'))]
              : [m('.span.result-time.empty-result-time ', { class: data ? 'text-danger' : '' }, m('span.hh', duration[0] >= 0 && duration[1] >= 0 ? `${duration[0]}:${duration[1]}` : '0:00'))]
          ]),
          m('.day-info-bottom', [
            first
              ? [
                m('span', { class: data && data.start_violation ? 'text-danger' : '' }, m('span', first[0], ':', first[1])),
                m('span', '-'),
                m('span', { class: data && data.end_violation ? 'text-danger' : '' }, m('span', last[0], ':', last[1]))
              ]
              : [
                m('span', ''),
                m('span', m.trust('&nbsp;')),
                m('span', '')
              ],
            popoverText ? m('a.text-info.clock-btn', {
              'data-toggle': 'popover',
              'data-content': popoverText,
              'data-html': 'true',
              'data-trigger': 'hover',
              title: 'Проходы',
            }, m('i.fa.fa-clock', {
              style: {
                'font-weight': 500,
                cursor: 'pointer'
              }
            })) : null,
            isWithoutPair ? m('i.fa.fa-exclamation.text-warning', {
              style: { 'font-size': '12px', 'line-height': '200%', 'padding-left': '5px' },
              title: 'Не все проходы имеют пару'
            }) : null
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
    const endDay = this.to_.endOf('day')
    let cursorEnd = cursor.endOf('month')
    const end = this.to_.endOf('month')

    const months = []

    while (cursor <= end) {
      months.push(m('.month', [
        m('.month-grid', this.createMonth(cursor, track)),
        m('.statistic-col', [
          m('.month-title', `${cursor.monthLong} (${cursor.toFormat('dd.MM.yyyy')} - ${endDay.diff(cursorEnd).values.milliseconds <= 0 ? endDay.toFormat('dd.MM.yyyy') : cursorEnd.toFormat('dd.MM.yyyy')})`),
          m('.total-val', this.total(cursor, track))
        ])
      ]))
      if (cursor !== cursor.startOf('month')) cursor = cursor.startOf('month')
      cursor = cursor.plus({ months: 1 })
      cursorEnd = cursorEnd.plus({ months: 1 })
    }

    return months
  }

  createNameOfWeekDay() {
    return m('.week-day-names', [
      m('span.day-name', 'ПН'),
      m('span.day-name', 'ВТ'),
      m('span.day-name', 'СР'),
      m('span.day-name', 'ЧТ'),
      m('span.day-name', 'ПТ'),
      m('span.day-name', 'СБ'),
      m('span.day-name', 'ВС'),
      m('span.statistic-col')
    ])
  }
}
