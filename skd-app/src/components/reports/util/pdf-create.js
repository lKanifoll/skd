import m from 'mithril'
import { jsPDF } from 'jspdf'
// eslint-disable-next-line import/no-unresolved
import 'jspdf-autotable'
// import { DateTime, Duration } from 'luxon'
import { Interval, Duration, DateTime } from 'luxon'
import '../../../../fonts/PTSans-Regular-normal'
import '../../../../fonts/PTSans-Bold-bold'
import ProgressBar from '../../progress-bar'

class pdf {
  constructor(data) {
    this.from_ = data.from
    this.to_ = data.to
    this.staff_ = data.staff
    this.countMounth_ = 0
    this.countDay_ = 0
    this.tableHeader_ = []
    this.tableBody_ = []
    this.additional_fields_ = data.additional_fields
    this.countTimeMode_ = data.count_time_mode
    this.lunchBreakMode_ = data.lunch_break_mode_
    this.lunchBreakLength_ = data.lunch_break_length_
    this.exportPairs_ = data.export_pairs_

    this.setHeader_ = data.field || []
    this.setBody_ = [
      {
        employee: 'body_cell_1_1',
        days: 'body_cell_1_3',
        calculation: 'body_cell_1_3',
      },
      {
        employee: 'body_cell_2_1',
        days: 'body_cell_2_3',
        calculation: 'body_cell_2_3',
      },
      {
        employee: 'body_cell_3_1',
        days: 'body_cell_3_3',
        calculation: 'body_cell_3_3',
      },
    ]
    // this.returnFileCb_ = vnode.attrs.returnCb() || (() => {})
  }

  total(month, track) {
    let sum = Duration.fromObject({ milliseconds: 0 })
    let cursor = month.startOf('month') > this.from_.startOf('month') ? month.startOf('month') : this.from_.startOf('month')
    const end = month.endOf('month') < this.to_.endOf('month') ? month.endOf('month') : this.to_.endOf('month')

    while (cursor <= end) {
      let temp = Duration.fromObject({ milliseconds: 0 })
      if (track[cursor.toFormat('dd.MM.yyyy')]) {
        if (this.countTimeMode_) {
          if (track[cursor.toFormat('dd.MM.yyyy')].durationWithPairs) {
            sum = sum.plus(track[cursor.toFormat('dd.MM.yyyy')].durationWithPairs)
            temp = track[cursor.toFormat('dd.MM.yyyy')].durationWithPairs
          }
        } else {
          sum = sum.plus(track[cursor.toFormat('dd.MM.yyyy')].last.diff(track[cursor.toFormat('dd.MM.yyyy')].first))
          temp = track[cursor.toFormat('dd.MM.yyyy')].last.diff(track[cursor.toFormat('dd.MM.yyyy')].first)
        }
        if (this.lunchBreakMode_) {
          const temp1 = temp.toFormat('mm')
          if (parseInt(temp1, 10) > parseInt(this.lunchBreakLength_, 10)) {
            sum = sum.minus({ minutes: this.lunchBreakLength_ })
          } else {
            sum = sum.minus(temp)
          }
        }
      }
      cursor = cursor.plus({ day: 1 })
    }

    // sum = sum.shiftTo('hours', 'minutes', 'seconds')
    return sum.toFormat('hh:mm')
  }

  createWeekRow(startW, endM, track) {
    let current_day = startW
    const week = {
      week: startW.weekNumber
    }
    const weekDuration = {
      week: ''
    }
    const basicWeek = ['Mn', 'Tu', 'We', 'Th', 'Fr', 'St', 'Sd']
    for (let i = 0; i < 7; i++) {
      if (current_day.weekday === i + 1 && endM.ts - current_day > 0) {
        const data = track[current_day.toFormat('dd.MM.yyyy')]
        let first, last, duration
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
            const temp = duration.toFormat('h:mm').split(':')
            if (temp[0] >= 0 && temp[1] >= 0) {
              duration = duration.toFormat('h:mm')
            } else {
              duration = '0:00'
            }
          } else {
            duration = '0:00'
          }
          first = data.first.toFormat('HH:mm')
          last = data.last.toFormat('HH:mm')
        }

        week[basicWeek[i]] = current_day.day
        week[`${basicWeek[i]}Data`] = (first && last) ? `${first} -\n${last}` : '----\n----'
        weekDuration[`${basicWeek[i]}Data`] = (first && last) ? `${duration}` : ''
        current_day = current_day.plus({ days: 1 })
      } else {
        week[basicWeek[i]] = ''
        week[`${basicWeek[i]}Data`] = ''
        weekDuration[`${basicWeek[i]}Data`] = ''
      }
    }
    return [week, weekDuration]
  }

  createWeekRowPairs(startW, endM, track) {
    let current_day = startW
    const week = {
      week: startW.weekNumber
    }
    const basicWeek = ['Mn', 'Tu', 'We', 'Th', 'Fr', 'St', 'Sd']
    for (let i = 0; i < 7; i++) {
      if (current_day.weekday === i + 1 && endM.ts - current_day > 0) {
        const data = track[current_day.toFormat('dd.MM.yyyy')]
        let pairsText = ''
        const pairs = []
        if (data && data.pairsPassages) {
          for (const item in data.pairsPassages) {
            pairs.push({
              enter: data.pairsPassages[item].enterance ? data.pairsPassages[item].enterance.time.toFormat('HH:mm') : '??:??',
              exit: data.pairsPassages[item].exit ? data.pairsPassages[item].exit.time.toFormat('HH:mm') : '??:??',
              duration: data.pairsPassages[item].lengthPair ? data.pairsPassages[item].lengthPair.toFormat('h:mm') : '??:??'
            })
            pairsText += `${pairs[item].enter} - ${pairs[item].exit} = ${pairs[item].duration}\n`
          }
        }

        week[basicWeek[i]] = current_day.day
        week[`${basicWeek[i]}Data`] = data && data.pairsPassages ? `${pairsText}` : '----'
        current_day = current_day.plus({ days: 1 })
      } else {
        week[basicWeek[i]] = ''
        week[`${basicWeek[i]}Data`] = ''
      }
    }
    return week
  }

  createMounthTable(startM, endM, track) {
    let current_data = startM
    let weekN = 1
    const table = []
    while (current_data.month === startM.month && endM.ts - current_data.ts > 0) {
      table.push(this.createWeekRow(current_data, endM, track)[0], this.createWeekRow(current_data, endM, track)[1])
      current_data = startM.plus({ weeks: weekN }).startOf('week')
      weekN++
    }
    return table
  }

  createMounthTablePairs(startM, endM, track) {
    let current_data = startM
    let weekN = 1
    const table = []
    while (current_data.month === startM.month && endM.ts - current_data.ts > 0) {
      table.push(this.createWeekRowPairs(current_data, endM, track))
      current_data = startM.plus({ weeks: weekN }).startOf('week')
      weekN++
    }
    return table
  }

  createPdf() {
    this.stage_ = 'Генерация PDF'
    this.countMounth_ = Math.ceil(Interval.fromDateTimes(this.from_, this.to_).toDuration('months').months)
    // eslint-disable-next-line new-cap
    const doc = new jsPDF({ putOnlyUsedFonts: true, orientation: 'portrait' })
    doc.setFont('PTSans-Regular') // set font
    let finalY = 5
    doc.setFontSize(12)
    doc.setTextColor(100)
    doc.text(`Режим расчета рабочего времени: ${this.countTimeMode_ ? 'учет проходов в течении дня' : 'первый проход - последний проход'}`, 15, finalY)
    doc.text(`Учет перерыва на обед: ${this.lunchBreakMode_ ? 'да' : 'нет'}`, 15, finalY + 5)
    let count = 0
    const arr = this.staff_.map(async item => new Promise((res) => window.setTimeout(() => {
      count++
      if (typeof item === 'object') {
        for (let i = 0; i < this.countMounth_; i++) {
          const start_ = i !== 0 ? this.from_.plus({ months: i }).startOf('month') : this.from_
          const end_ = i !== this.countMounth_ - 1 ? this.from_.plus({ months: i }).endOf('month') : this.to_
          const dataMonth = this.createMounthTable(start_, end_, item.track)
          let dataMonthPairs = ''
          if (this.countTimeMode_ && (this.exportPairs_ === '1')) {
            dataMonthPairs = this.createMounthTablePairs(start_, end_, item.track)
          }
          const addProps = this.additional_fields_.map(field => {
            if (item.employee.data_[field.value]) {
              return item.employee.data_[field.value]
            }
            return ' '
          })

          doc.setFontSize(14)
          doc.setTextColor(0, 0, 0)
          doc.text(item.employee.full_name, 15, finalY + 25)
          doc.setFontSize(10)
          doc.setTextColor(100)
          const addFieldsText = addProps.filter(elem => elem !== ' ')
          doc.text(addFieldsText.join(', '), 15, finalY + 30)
          doc.setTextColor(0, 0, 0)
          doc.setFontSize(10)
          doc.text(`${start_.toFormat('y LLLL', { locale: 'ru' })} - рабочее время: ${this.total(start_, item.track)}`, 15, finalY + 35)
          doc.autoTable({
            startY: finalY + 40,
            startX: 0,
            styles: { font: 'PTSans-Regular', fontStyle: 'normal' },
            columnStyles: {
              0: { fontSize: 12 },
              1: { font: 'PTSans-Bold', fontStyle: 'bold', fontSize: 12 },
              3: { font: 'PTSans-Bold', fontStyle: 'bold', fontSize: 12 },
              5: { font: 'PTSans-Bold', fontStyle: 'bold', fontSize: 12 },
              7: { font: 'PTSans-Bold', fontStyle: 'bold', fontSize: 12 },
              9: { font: 'PTSans-Bold', fontStyle: 'bold', fontSize: 12 },
              11: { font: 'PTSans-Bold', fontStyle: 'bold', fontSize: 12 },
              13: { font: 'PTSans-Bold', fontStyle: 'bold', fontSize: 12 },
            },
            head: [
              [
                { id: 'week', content: 'Неделя' },
                { id: 'Mn', content: 'Пн', colSpan: 2 },
                { id: 'Tu', content: 'Вт', colSpan: 2 },
                { id: 'We', content: 'Ср', colSpan: 2 },
                { id: 'Th', content: 'Чт', colSpan: 2 },
                { id: 'Fr', content: 'Пт', colSpan: 2 },
                { id: 'St', content: 'Сб', colSpan: 2 },
                { id: 'Sd', content: 'Вс', colSpan: 2 },
              ]
            ],
            body: dataMonth,
            columns: [
              { dataKey: 'week' },
              { dataKey: 'Mn' },
              { dataKey: 'MnData' },
              { dataKey: 'Tu' },
              { dataKey: 'TuData' },
              { dataKey: 'We' },
              { dataKey: 'WeData' },
              { dataKey: 'Th' },
              { dataKey: 'ThData' },
              { dataKey: 'Fr' },
              { dataKey: 'FrData' },
              { dataKey: 'St' },
              { dataKey: 'StData' },
              { dataKey: 'Sd' },
              { dataKey: 'SdData' },
            ],
            didParseCell(data) {
              if (data.row.index % 2 !== 0) {
              // data.cell.styles.fillColor = [240, 248, 255]
                data.cell.styles.fontStyle = 'bold'
                data.cell.styles.font = 'PTSans-Bold'
                data.cell.styles.fontSize = 11
              }
            }
          })
          finalY = doc.lastAutoTable.finalY

          if (this.countTimeMode_ && (this.exportPairs_ === '1')) {
            doc.text('Пары проходов в течении дня', 15, finalY + 10)
            doc.autoTable({
              startY: finalY + 15,
              startX: 0,
              styles: { font: 'PTSans-Regular', fontStyle: 'normal', fontSize: 7 },
              theme: 'grid',
              columnStyles: {
                0: { fontSize: 10 },
                1: { font: 'PTSans-Bold', fontStyle: 'bold', fontSize: 10 },
                3: { font: 'PTSans-Bold', fontStyle: 'bold', fontSize: 10 },
                5: { font: 'PTSans-Bold', fontStyle: 'bold', fontSize: 10 },
                7: { font: 'PTSans-Bold', fontStyle: 'bold', fontSize: 10 },
                9: { font: 'PTSans-Bold', fontStyle: 'bold', fontSize: 10 },
                11: { font: 'PTSans-Bold', fontStyle: 'bold', fontSize: 10 },
                13: { font: 'PTSans-Bold', fontStyle: 'bold', fontSize: 10 },
              },
              head: [
                [
                  { id: 'week', content: 'Неделя' },
                  { id: 'Mn', content: 'Пн', colSpan: 2 },
                  { id: 'Tu', content: 'Вт', colSpan: 2 },
                  { id: 'We', content: 'Ср', colSpan: 2 },
                  { id: 'Th', content: 'Чт', colSpan: 2 },
                  { id: 'Fr', content: 'Пт', colSpan: 2 },
                  { id: 'St', content: 'Сб', colSpan: 2 },
                  { id: 'Sd', content: 'Вс', colSpan: 2 },
                ]
              ],
              body: dataMonthPairs,
              columns: [
                { dataKey: 'week' },
                { dataKey: 'Mn' },
                { dataKey: 'MnData' },
                { dataKey: 'Tu' },
                { dataKey: 'TuData' },
                { dataKey: 'We' },
                { dataKey: 'WeData' },
                { dataKey: 'Th' },
                { dataKey: 'ThData' },
                { dataKey: 'Fr' },
                { dataKey: 'FrData' },
                { dataKey: 'St' },
                { dataKey: 'StData' },
                { dataKey: 'Sd' },
                { dataKey: 'SdData' },
              ]
            })
            finalY = doc.lastAutoTable.finalY
          }
        }
      } else {
        doc.setFontSize(16)
        doc.setTextColor(0, 0, 0)
        doc.text(item || '', 15, finalY + 15)
      }
      this.progress_ = Math.ceil((count * 100) / this.staff_.length)
      m.render(document.getElementById('download_progress-bar'), this.progress_ && this.progress_ < 100
        ? m(ProgressBar, {
          progress: this.progress_,
          stage: this.stage_
        })
        : null)
      res()
    }, 3)))
    Promise.all(arr).then(() => {
      this.countDay_ = Math.round(Interval.fromDateTimes(this.from_, this.to_).toDuration('days').days)
      doc.save(`tt_export_${DateTime.local().toFormat('dd.MM.yyyy__HH:mm')}.pdf`)
    })
  }
} export default pdf
