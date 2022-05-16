import { jsPDF } from 'jspdf'
// import { DateTime, Duration } from 'luxon'
import { Interval } from 'luxon'
import PTSansRegular from '../../../../fonts/PTSans-Regular.ttf'
import PTSansBold from '../../../../fonts/PTSans-Bold.ttf'

class pdf {
  constructor(data) {
    this.from_ = data.from
    this.to_ = data.to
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

  createTHead() {
    const tHead = []
    tHead.push(this.setHeader_[0])
    for (let i = 0; (i < this.countDay_ && i < 14); i++) {
      const field = {}
      for (const key in this.setHeader_[1]) {
        field[key] = `${this.setHeader_[1][key]}-${i}`
      }

      tHead.push(field)
    }
    tHead.push(this.setHeader_[2])
    console.log(tHead)
    return tHead
  }

  createTBody() {
    const tBody = []

    for (const row of this.setBody_) {
      const field = {}
      field.employee = row.employee
      for (let i = 0; (i < this.countDay_ && i < 14); i++) {
        field[`days-${i}`] = `${i}`
      }
      field.calculation = row.calculation
      tBody.push(field)
    }

    console.log(tBody)
    return tBody
  }

  createPdf() {
    this.countDay_ = Math.round(Interval.fromDateTimes(this.from_, this.to_).toDuration('days').days)

    this.tableHeader_ = this.createTHead()
    this.tableBody_ = this.createTBody()
    // eslint-disable-next-line new-cap
    const doc = new jsPDF({ putOnlyUsedFonts: true, orientation: 'landscape' })
    doc.addFont(PTSansRegular, 'PTSans', 'normal')
    doc.addFont(PTSansBold, 'PTSans', 'bold')
    doc.setFont('PTSans') // set font
    doc.setFontSize(8)
    doc.table(1, 1, this.tableBody_, this.tableHeader_, { autoSize: true })
    // this.returnFileCb_(doc)
    doc.save('1.pdf')
  }
} export default pdf
