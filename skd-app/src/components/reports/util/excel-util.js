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
class ExcelUtil {
  constructor(from, to) {
    this.totalRowNum = 0
    this.underRowNum = 0
    this.overRowNum = 0
    this.from_ = from
    this.to_ = to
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
    rowNum = this.createWeek(sheet, rowNum, track)

    const month = dt.month
    const end = dt.endOf('month')
    const weeks = []

    dt = dt.startOf('week')
    while (dt <= end && dt <= this.to_) {
      weeks.push(this.createWeek(dt, month, track))
      dt = dt.plus({ days: 7 })
    }
    this.generateMonthStatistic(sheet, { total: 0, over: 0, under: 0 })
    rowNum++
    rowNum++
    rowNum++
    return rowNum
  }

  createWeek(sheet, rowNum, data) {
    this.createDay(sheet, rowNum, data)
    rowNum++
    return rowNum
  }

  createDay(sheet, rowNum) {
    return rowNum
  }

  createWeekHeader(sheet, rowNum, month) {
    const weekDaysName = sheet.getRow(rowNum)
    weekDaysName.values = [month, 'неделя', 'ПН', '', 'ВТ', '', 'СР', '', 'ЧТ', '', 'ПТ', '', 'СБ', '', 'ВС', '']
    weekDaysName.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      if (colNumber === 2) {
        cell.fill = LIGHT_GREY
      } if (colNumber >= 3 && colNumber <= 12) {
        cell.fill = LIGHT_BLUE
      }
      if (colNumber >= 13 && colNumber <= 16) {
        cell.fill = LIGHT_GREY
      }
    })
    rowNum++
    this.totalRowNum = rowNum
    this.overRowNum = rowNum + 1
    this.underRowNum = rowNum + 2
    return rowNum
  }

  generateMonthStatistic(sheet, statictic) {
    sheet.getCell(`A${this.totalRowNum}`).value = `Всего: ${statictic.total}`
    sheet.getCell(`A${this.overRowNum}`).value = `Переработка: ${statictic.over}`
    sheet.getCell(`A${this.underRowNum}`).value = `Недоработка: ${statictic.under}`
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
