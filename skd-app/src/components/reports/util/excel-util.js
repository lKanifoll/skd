import { DateTime, Duration } from 'luxon'

const LIGHT_GREY = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'D3D3D3' }
}
const LIGHT_RED = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFE4E1' }// MistyRose color
}
const LIGHT_GREEN = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'F0FFF0' }// Honeydew color
}
const LIGHT_BLUE = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'ADD8E6' }
}
const COL_NAME = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P']

class ExcelUtil {
  constructor(from, to, countTimeMode, startTime, endTime, dayLength, lunchBreakMode, lunchBreakLength) {
    this.totalRowNum = 0
    this.underRowNum = 0
    this.overRowNum = 0
    this.from_ = from
    this.to_ = to
    this.countTimeMode_ = countTimeMode
    this.lunchBreakMode_ = lunchBreakMode
    this.lunchBreakLength_ = lunchBreakLength
    this.startTime = startTime
    this.endTime = endTime
    this.dayLength = dayLength
    this.overwork = Duration.fromObject({ milliseconds: 0 })
    this.underwork = Duration.fromObject({ milliseconds: 0 })
    this.total = Duration.fromObject({ milliseconds: 0 })
  }

  setAutoColumnWidth(worksheet) {
    worksheet.columns.forEach(column => {
      const lengths = column.values.map(v => v.toString().length)
      const maxLength = Math.max(...lengths.filter(v => typeof v === 'number'))
      column.width = maxLength
    })
  }

  setCellsBackground(sheet, cells, background) {
    cells.forEach(item => { sheet.getCell(item).fill = background })
  }

  setRowBackground(row, color) {
    row.eachCell((cell) => {
      cell.fill = color
    })
  }

  setAllBorders(cell) {
    cell.border = {
      top: { style: 'thin' },
      right: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
    }
  }

  generateMonths(sheet, rowNum, track) {
    let cursor = this.from_.startOf('day')
    let cursorEnd = cursor.endOf('month')
    const end = this.to_.endOf('month')

    while (cursor <= end) {
      rowNum = this.createMonth(sheet, rowNum, `${cursor.monthLong} ${cursor.year}`, cursor, track)
      if (cursor !== cursor.startOf('month')) cursor = cursor.startOf('month')
      cursor = cursor.plus({ months: 1 })
      cursorEnd = cursorEnd.plus({ months: 1 })
    }
    return rowNum
  }

  createMonth(sheet, rowNum, monthName, dt, track) {
    rowNum = this.createWeekHeader(sheet, rowNum, monthName)

    const month = dt.month
    const end = dt.endOf('month')

    dt = dt.startOf('week')
    while (dt <= end && dt <= this.to_) {
      rowNum = this.createWeek(sheet, rowNum, dt, month, track)
      dt = dt.plus({ days: 7 })
    }
    const statistics = { total: this.total, over: this.overwork, under: this.underwork }
    this.generateMonthStatistic(sheet, statistics)
    this.overwork = Duration.fromObject({ milliseconds: 0 })
    this.underwork = Duration.fromObject({ milliseconds: 0 })
    this.total = Duration.fromObject({ milliseconds: 0 })
    rowNum++
    return rowNum
  }

  createWeek(sheet, rowNum, dt, month, track) {
    const weekTop = ['', dt.weekNumber]
    const notesTop = ['', '']
    const weekBottom = ['', '']
    const notesBottom = ['', '']
    const over = ['', '']
    let workStart = DateTime.fromFormat(this.startTime, 'HH:mm')
    let workEnd = DateTime.fromFormat(this.endTime, 'HH:mm')
    const dayLength = Duration.fromObject({ minutes: this.dayLength })
    for (let i = 0; i < 7; ++i) {
      if (month === dt.month && this.from_ <= dt && dt <= this.to_) {
        const data = track[dt.toFormat('dd.MM.yyyy')]
        let duration = '00:00', first, last
        let popoverText = ''
        const pairs = []
        if (data) {
          workStart = workStart.set({ day: data.first.day, month: data.first.month, year: data.first.year })
          workEnd = workEnd.set({ day: data.last.day, month: data.last.month, year: data.last.year })
          if (this.countTimeMode_) {
            duration = data.durationWithPairs
          } else {
            duration = data.last.diff(data.first)
          }
          if (this.lunchBreakMode_ && duration) {
            duration = duration.minus({ minutes: this.lunchBreakLength_ })
            if (duration < 0) {
              duration = Duration.fromObject({ milliseconds: 0 })
            }
          }
          if (duration) {
            const diff = dayLength.minus(duration)
            if (diff < 0) {
              this.overwork = this.overwork.plus(diff)
              over.push('O', '')
            } else {
              this.underwork = this.underwork.plus(diff)
              over.push('', '')
            }
            this.total = this.total.plus(duration)
          } else { duration = '00:00'; over.push('', '') }
          first = data.first
          last = data.last
          for (const item in data.pairsPassages) {
            pairs.push({
              enter: data.pairsPassages[item].enterance ? data.pairsPassages[item].enterance.time.toFormat('HH:mm') : '??:??',
              exit: data.pairsPassages[item].exit ? data.pairsPassages[item].exit.time.toFormat('HH:mm') : '??:??',
              duration: data.pairsPassages[item].lengthPair ? data.pairsPassages[item].lengthPair.toFormat('h:mm') : '??:??'
            })
            popoverText += `${pairs[item].enter} - ${pairs[item].exit} = ${pairs[item].duration}\n`
          }
          notesTop.push(popoverText,
            data.start_violation ? `Опоздание на ${data.first.diff(workStart).toFormat('h:mm')}` : '')
          notesBottom.push((data.length_violation || (data.hasViolationsWithPairs && this.countTimeMode_)) ? `Недоработка ${
            duration === '00:00' ? dayLength.toFormat('hh:mm') : dayLength.minus(duration).toFormat('hh:mm')}` : '')
          notesBottom.push(data.end_violation ? `Уход раньше на ${workEnd.diff(data.last).toFormat('h:mm')}` : '')
          first = data.first.toFormat('HH:mm')
          last = data.last.toFormat('HH:mm')
          if (duration !== '00:00') { duration = duration.toFormat('hh:mm') }
        } else { notesTop.push('', ''); notesBottom.push('', ''); over.push('', '') }
        weekTop.push(dt.day, first || '')
        weekBottom.push(duration || '', last || '')
      } else { weekTop.push('', ''); weekBottom.push('', ''); notesTop.push('', ''); notesBottom.push('', ''); over.push('', '') }

      dt = dt.plus({ days: 1 })
    }
    sheet.getRow(rowNum).values = weekTop
    sheet.getRow(rowNum).eachCell(cell => { cell.alignment = { vertical: 'middle', horizontal: 'center' } })
    for (let i = 0; i < weekTop.length; i++) {
      if (notesTop[i]) {
        this.addCommentToCell(sheet.getCell(`${COL_NAME[i]}${rowNum}`), notesTop[i])
      }
    }
    rowNum++
    sheet.getRow(rowNum).values = weekBottom
    sheet.getRow(rowNum).eachCell(cell => { cell.alignment = { vertical: 'middle', horizontal: 'center' } })
    for (let j = 0; j < weekBottom.length; j++) {
      if (notesBottom[j]) {
        this.addCommentToCell(sheet.getCell(`${COL_NAME[j]}${rowNum}`), notesBottom[j])
        if (COL_NAME[j] === 'C' || COL_NAME[j] === 'E' || COL_NAME[j] === 'G' || COL_NAME[j] === 'I' || COL_NAME[j] === 'K' || COL_NAME[j] === 'M' || COL_NAME[j] === 'O') {
          sheet.getCell(`${COL_NAME[j]}${rowNum}`).fill = LIGHT_RED
        }
      }
      if (over[j] && sheet.getCell(`${COL_NAME[j]}${rowNum - 1}`).value) {
        sheet.getCell(`${COL_NAME[j]}${rowNum}`).fill = LIGHT_GREEN
      }
    }
    this.addStyle(sheet, rowNum)
    rowNum++
    return rowNum
  }

  addStyle(sheet, rowNum) {
    COL_NAME.forEach(col => {
      if (col === 'B') {
        sheet.mergeCells(`${col}${rowNum - 1}:${col}${rowNum}`)
        this.setAllBorders(sheet.getCell(`${col}${rowNum - 1}`))
      }
      if (col === 'C' || col === 'E' || col === 'G' || col === 'I' || col === 'K' || col === 'M' || col === 'O') {
        sheet.getCell(`${col}${rowNum - 1}`).border = { top: { style: 'thin' }, left: { style: 'thin' } }
        if (sheet.getCell(`${col}${rowNum - 1}`).value) {
          sheet.getCell(`${col}${rowNum - 1}`).fill = LIGHT_GREY
          sheet.getCell(`${col}${rowNum - 1}`).font = { bold: true }
          sheet.getCell(`${col}${rowNum}`).font = { bold: true }
        }
        sheet.getCell(`${col}${rowNum}`).border = { bottom: { style: 'thin' }, left: { style: 'thin' } }
        if (col === 'M' || col === 'O') {
          sheet.getCell(`${col}${rowNum}`).fill = LIGHT_GREY
          sheet.getCell(`${col}${rowNum - 1}`).fill = LIGHT_GREY
        }
      }
      if (col === 'D' || col === 'F' || col === 'H' || col === 'J' || col === 'L' || col === 'N' || col === 'P') {
        sheet.getCell(`${col}${rowNum - 1}`).border = { top: { style: 'thin' }, right: { style: 'thin' } }
        sheet.getCell(`${col}${rowNum}`).border = { bottom: { style: 'thin' }, right: { style: 'thin' } }
        if (col === 'N' || col === 'P') {
          sheet.getCell(`${col}${rowNum}`).fill = LIGHT_GREY
          sheet.getCell(`${col}${rowNum - 1}`).fill = LIGHT_GREY
        }
      }
    })
  }

  createWeekHeader(sheet, rowNum, month) {
    const weekDaysName = sheet.getRow(rowNum)
    weekDaysName.values = [month, 'неделя', 'ПН', '', 'ВТ', '', 'СР', '', 'ЧТ', '', 'ПТ', '', 'СБ', '', 'ВС', '']
    weekDaysName.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      if (colNumber !== 1) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' }
      }
      if (colNumber === 2) {
        cell.fill = LIGHT_GREY
        this.setAllBorders(cell)
      } if (colNumber >= 3 && colNumber <= 12) {
        cell.fill = LIGHT_BLUE
        cell.font = { bold: true }
        this.setAllBorders(cell)
      }
      if (colNumber >= 13 && colNumber <= 16) {
        cell.fill = LIGHT_GREY
        cell.font = { bold: true }
        this.setAllBorders(cell)
      }
    })
    sheet.mergeCells(`C${rowNum}:D${rowNum}`)
    sheet.mergeCells(`E${rowNum}:F${rowNum}`)
    sheet.mergeCells(`G${rowNum}:H${rowNum}`)
    sheet.mergeCells(`I${rowNum}:J${rowNum}`)
    sheet.mergeCells(`K${rowNum}:L${rowNum}`)
    sheet.mergeCells(`M${rowNum}:N${rowNum}`)
    sheet.mergeCells(`O${rowNum}:P${rowNum}`)
    rowNum++
    this.totalRowNum = rowNum
    this.overRowNum = rowNum + 1
    this.underRowNum = rowNum + 2
    return rowNum
  }

  generateMonthStatistic(sheet, statictic) {
    sheet.getCell(`A${this.totalRowNum}`).value = `Всего: ${statictic.total.toFormat('hh:mm')}`
    sheet.getCell(`A${this.totalRowNum}`).alignment = { vertical: 'middle', horizontal: 'left' }
    sheet.getCell(`A${this.overRowNum}`).value = `Переработка: ${statictic.over.toFormat('hh:mm').replaceAll('-', '')}`
    sheet.getCell(`A${this.overRowNum}`).alignment = { vertical: 'middle', horizontal: 'left' }
    sheet.getCell(`A${this.underRowNum}`).value = `Недоработка: ${statictic.under.toFormat('hh:mm')}`
    sheet.getCell(`A${this.underRowNum}`).alignment = { vertical: 'middle', horizontal: 'left' }
  }

  generateLegend(workbook) {
    const legend = workbook.addWorksheet('Легенда')
    legend.getCell('C2').value = 'День недели и число'
    legend.getCell('F2').value = 'Время прихода на работу'
    legend.getCell('C5').value = 'Суммарное время за день'
    legend.getCell('F5').value = 'Время ухода с работы'
    this.generateExampleCell(legend, 3)

    legend.getCell('B8').value = 'Показываем проходы в течении дня'
    this.generateExampleCell(legend, 8)
    this.addCommentToCell(legend.getCell('D8'), '13:34 - 13:41 = 0:07\n15:09 - 15:10 = 0:01')

    legend.getCell('B12').value = 'НЕ показываем проходы в течении дня'
    this.generateExampleCell(legend, 12)

    legend.getCell('B16').value = 'Есть суммарная недоработка за день'
    this.generateExampleCell(legend, 16, true)
    this.addCommentToCell(legend.getCell('D17'), 'Недоработка 2:30')

    legend.getCell('B20').value = 'Есть опоздание'
    this.generateExampleCell(legend, 20, true)
    this.addCommentToCell(legend.getCell('E20'), 'Опоздание на 2:30')

    legend.getCell('B24').value = 'Есть уход раньше'
    this.generateExampleCell(legend, 24, true)
    this.addCommentToCell(legend.getCell('E25'), 'Уход раньше на 2:30')

    legend.getCell('B28').value = 'Показываем проходы в течении дня, есть суммарная недоработка, опоздание и уход раньше'
    legend.mergeCells('B28:B29')
    legend.getCell('B28').alignment = { wrapText: true }
    this.generateExampleCell(legend, 28, true)
    this.addCommentToCell(legend.getCell('D28'), '13:34 - 13:41 = 0:07\n15:09 - 15:10 = 0:01')
    this.addCommentToCell(legend.getCell('D29'), 'Опоздание на 2:30')
    this.addCommentToCell(legend.getCell('E28'), 'Опоздание на 2:30')
    this.addCommentToCell(legend.getCell('E29'), 'Уход раньше на 2:30')

    legend.getCell('B32').value = 'Есть переработка'
    this.generateExampleCell(legend, 32)
    legend.getCell('D33').fill = LIGHT_GREEN

    legend.getColumn('B').width = 40
    legend.getColumn('C').width = 20
  }

  addCommentToCell(cell, text) {
    cell.note = { texts: [{ text }] }
  }

  generateExampleCell(sheet, rowNum, hasErrorColor = false) {
    sheet.getCell(`D${rowNum}`).value = 3
    sheet.getCell(`D${rowNum}`).font = { bold: true }
    sheet.getCell(`D${rowNum}`).border = { top: { style: 'thin' }, left: { style: 'thin' } }
    sheet.getCell(`D${rowNum}`).fill = LIGHT_GREY
    sheet.getCell(`D${rowNum}`).alignment = { vertical: 'middle', horizontal: 'center' }

    sheet.getCell(`E${rowNum}`).value = '9:00'
    sheet.getCell(`E${rowNum}`).border = { top: { style: 'thin' }, right: { style: 'thin' } }
    sheet.getCell(`E${rowNum}`).alignment = { vertical: 'middle', horizontal: 'center' }

    sheet.getCell(`D${rowNum + 1}`).value = '8:00'
    sheet.getCell(`D${rowNum + 1}`).font = { bold: true }
    sheet.getCell(`D${rowNum + 1}`).border = { bottom: { style: 'thin' }, left: { style: 'thin' } }
    if (hasErrorColor) {
      sheet.getCell(`D${rowNum + 1}`).fill = LIGHT_RED
    }
    sheet.getCell(`D${rowNum + 1}`).alignment = { vertical: 'middle', horizontal: 'center' }

    sheet.getCell(`E${rowNum + 1}`).value = '18:00'
    sheet.getCell(`E${rowNum + 1}`).border = { bottom: { style: 'thin' }, right: { style: 'thin' } }
    sheet.getCell(`E${rowNum + 1}`).alignment = { vertical: 'middle', horizontal: 'center' }
  }

  setInfoHeader(sheet, countTimeMode, period, lunchBreakMode) {
    sheet.getCell('A1').value = 'Дата cоздания отчета'
    sheet.getCell('A1').border = { top: { style: 'thin' }, left: { style: 'thin' } }
    sheet.getCell('A1').font = { bold: true }
    sheet.getCell('B1').value = new Date().toLocaleDateString()
    sheet.mergeCells('B1:C1')
    sheet.getCell('B1').border = { top: { style: 'thin' }, right: { style: 'thin' } }
    sheet.getCell('A2').value = 'Период отчета'
    sheet.getCell('A2').font = { bold: true }
    sheet.getCell('A2').border = { bottom: { style: 'thin' }, left: { style: 'thin' } }
    sheet.getCell('B2').value = period
    sheet.mergeCells('B2:C2')
    sheet.getCell('B2').border = { bottom: { style: 'thin' }, right: { style: 'thin' } }
    sheet.getCell('A4').value = 'Режим расчета рабочего времени'
    sheet.getCell('A4').font = { bold: true }
    sheet.getCell('A4').border = { top: { style: 'thin' }, left: { style: 'thin' } }
    sheet.getCell('B4').value = countTimeMode ? 'учет проходов в течении дня\n' : 'первый проход - последний проход\n'
    sheet.mergeCells('B4:C4')
    sheet.getCell('B4').border = { top: { style: 'thin' }, right: { style: 'thin' } }
    sheet.getCell('A5').value = 'Учет перерыва на обед'
    sheet.getCell('A5').font = { bold: true }
    sheet.getCell('A5').border = { bottom: { style: 'thin' }, left: { style: 'thin' } }
    sheet.getCell('B5').value = lunchBreakMode ? 'да' : 'нет'
    sheet.mergeCells('B5:C5')
    sheet.getCell('B5').border = { bottom: { style: 'thin' }, right: { style: 'thin' } }
    this.setCellsBackground(sheet, ['A1', 'B1', 'A2', 'B2', 'A4', 'B4', 'A5', 'B5'], LIGHT_GREY)
  }
} export default ExcelUtil
