import { jsPDF } from 'jspdf'
// eslint-disable-next-line import/no-unresolved
import 'jspdf-autotable'
// import { DateTime, Duration } from 'luxon'
import { Interval } from 'luxon'
import '../../../../fonts/PTSans-Regular-normal'
import '../../../../fonts/PTSans-Bold-bold'

class pdf {
  constructor(data) {
    this.from_ = data.from
    this.to_ = data.to
    this.staff_ = data.staff
    this.countMounth_ = 0
    this.countDay_ = 0
    this.tableHeader_ = []
    this.tableBody_ = []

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

  createWeekRow(startW, endM) {
    let current_day = startW
    const week = {
      week: startW.weekNumber
    }
    const basicWeek = ['Mn', 'Tu', 'We', 'Th', 'Fr', 'St', 'Sd']
    for (let i = 0; i < 7; i++) {
      if (current_day.weekday === i + 1 && endM.ts - current_day > 0) {
        week[basicWeek[i]] = current_day.day
        week[`${basicWeek[i]}Data`] = '10:00 - 18:00'
        current_day = current_day.plus({ days: 1 })
      } else {
        week[basicWeek[i]] = ''
        week[`${basicWeek[i]}Data`] = ''
      }
    }
    return week
  }

  createMounthTable(startM, endM) {
    let current_data = startM
    let weekN = 1
    const table = []
    while (current_data.month === startM.month && endM.ts - current_data.ts > 0) {
      table.push(this.createWeekRow(current_data, endM))
      current_data = startM.plus({ weeks: weekN }).startOf('week')
      weekN++
    }
    return table
  }

  createPdf() {
    this.countMounth_ = Math.ceil(Interval.fromDateTimes(this.from_, this.to_).toDuration('months').months)
    // eslint-disable-next-line new-cap
    const doc = new jsPDF({ putOnlyUsedFonts: true, orientation: 'portrait' })
    doc.setFont('PTSans-Regular') // set font
    doc.setFontSize(12)
    let finalY = 5

    this.staff_.forEach((item, index) => {
      console.log(index)
      for (let i = 0; i < this.countMounth_; i++) {
        const start_ = i !== 0 ? this.from_.plus({ months: i }).startOf('month') : this.from_
        const end_ = i !== this.countMounth_ - 1 ? this.from_.plus({ months: i }).endOf('month') : this.to_
        const dataMonth = this.createMounthTable(start_, end_)

        doc.text(item.employee.full_name, 15, finalY)
        doc.text(start_.toFormat('y LLLL', { locale: 'ru' }), 15, finalY + 5)
        doc.autoTable({
          startY: finalY + 10,
          startX: 0,
          styles: { font: 'PTSans-Regular', fontStyle: 'normal' },
          body: dataMonth,
          columns: [
            { header: 'Неделя', dataKey: 'week' },
            { header: 'Пн', dataKey: 'Mn' },
            { header: '', dataKey: 'MnData' },
            { header: 'Вт', dataKey: 'Tu' },
            { header: '', dataKey: 'TuData' },
            { header: 'Ср', dataKey: 'We' },
            { header: '', dataKey: 'WeData' },
            { header: 'Чт', dataKey: 'Th' },
            { header: '', dataKey: 'ThData' },
            { header: 'Пт', dataKey: 'Fr' },
            { header: '', dataKey: 'FrData' },
            { header: 'Сб', dataKey: 'St' },
            { header: '', dataKey: 'StData' },
            { header: 'Вс', dataKey: 'Sd' },
            { header: '', dataKey: 'SdData' },
          ]
        })
        finalY = doc.lastAutoTable.finalY + 20
      }
    })
    this.countDay_ = Math.round(Interval.fromDateTimes(this.from_, this.to_).toDuration('days').days)

    // this.tableHeader_ = this.createTHead()
    // this.tableBody_ = this.createTBody()
    // const finalY = doc.lastAutoTable.finalY || 10
    // doc.autoTable({
    //   startX: 0,
    //   startY: doc.lastAutoTable.finalY + 10,
    //   // headStyle: { font: 'PTSans-Bold', fontStyle: 'bold' },
    //   styles: { font: 'PTSans-Regular', fontStyle: 'normal' },

    //   body: [
    //     {
    //       week: 1, Mn: 10, MnData: '10:00 - 18:00', Tu: 11, TuData: '10:00 - 18:00', We: 12, WeData: '10:00 - 18:00', Th: 13, ThData: '10:00 - 18:00', Fr: 14, FrData: '10:00 - 18:00', St: 15, StData: '10:00 - 18:00', Sd: 16, SdData: '10:00 - 18:00'
    //     },
    //     {
    //       week: 2, Mn: 17, MnData: '10:00 - 18:00', Tu: 18, TuData: '10:00 - 18:00', We: 19, WeData: '10:00 - 18:00', Th: 20, ThData: '10:00 - 18:00', Fr: 21, FrData: '10:00 - 18:00', St: 22, StData: '10:00 - 18:00', Sd: 23, SdData: ' - '
    //     },
    //     {
    //       week: 3, Mn: 24, MnData: '10:00 - 18:00', Tu: 25, TuData: '10:00 - 18:00', We: 26, WeData: '10:00 - 18:00', Th: 27, ThData: '10:00 - 18:00', Fr: 28, FrData: '10:00 - 18:00', St: 29, StData: '10:00 - 18:00', Sd: 30, SdData: '10:00 - 18:00'
    //     },
    //   ],
    //   columns: [
    //     { header: 'Неделя', dataKey: 'week' },
    //     { header: 'Пн', dataKey: 'Mn' },
    //     { header: '', dataKey: 'MnData' },
    //     { header: 'Вт', dataKey: 'Tu' },
    //     { header: '', dataKey: 'TuData' },
    //     { header: 'Ср', dataKey: 'We' },
    //     { header: '', dataKey: 'WeData' },
    //     { header: 'Чт', dataKey: 'Th' },
    //     { header: '', dataKey: 'ThData' },
    //     { header: 'Пт', dataKey: 'Fr' },
    //     { header: '', dataKey: 'FrData' },
    //     { header: 'Сб', dataKey: 'St' },
    //     { header: '', dataKey: 'StData' },
    //     { header: 'Вс', dataKey: 'Sd' },
    //     { header: '', dataKey: 'SdData' },
    //   ],
    // })
    // console.log(doc.lastAutoTable.finalY)
    // doc.table(1, 1, this.tableBody_, this.tableHeader_, { autoSize: true })
    // doc.table(1, 1, this.tableBody_, this.tableHeader_, { autoSize: true })
    // this.returnFileCb_(doc)
    doc.save('1.pdf')
  }
} export default pdf
