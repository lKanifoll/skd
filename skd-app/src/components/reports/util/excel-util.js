const LIGHT_GREY = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'D3D3D3' }
}
const LIGHT_RED = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'F08080' }
}
class ExcelUtil {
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

  // generateMonths(sheet, rowNum) {}

  // createMonth(sheet, rowNum) {}

  // createWeek() {}

  createWeekHeader(sheet, rowNum, month) {
    const weekDaysName = sheet.getRow(rowNum)
    weekDaysName.values = [month, 'неделя', 'ПН', '', 'ВТ', '', 'СР', '', 'ЧТ', '', 'ПТ', '', 'СБ', '', 'ВС', '']
    rowNum++
    return rowNum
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

    legend.getCell('B12').value = 'НЕ показываем проходы в течении дня'
    this.generateExampleCell(legend, 12)

    legend.getCell('B16').value = 'Есть суммарная недоработка за день'
    this.generateExampleCell(legend, 16, true)

    legend.getCell('B20').value = 'Есть опоздание'
    this.generateExampleCell(legend, 20, true)

    legend.getCell('B24').value = 'Есть уход раньше'
    this.generateExampleCell(legend, 24, true)

    legend.getCell('B28').value = 'Показываем проходы в течении дня, есть суммарная недоработка, опоздание и уход раньше'
    this.generateExampleCell(legend, 28, true)
  }

  generateExampleCell(sheet, rowNum, hasErrorColor = false) {
    sheet.getCell(`D${rowNum}`).value = 3
    sheet.getCell(`D${rowNum}`).font = { bold: true }
    sheet.getCell(`D${rowNum}`).border = { top: { style: 'thin' }, left: { style: 'thin' } }
    sheet.getCell(`D${rowNum}`).fill = LIGHT_GREY

    sheet.getCell(`E${rowNum}`).value = '9:00'
    sheet.getCell(`E${rowNum}`).border = { top: { style: 'thin' }, right: { style: 'thin' } }

    sheet.getCell(`D${rowNum + 1}`).value = '8:00'
    sheet.getCell(`D${rowNum + 1}`).font = { bold: true }
    sheet.getCell(`D${rowNum + 1}`).border = { bottom: { style: 'thin' }, left: { style: 'thin' } }
    if (hasErrorColor) {
      sheet.getCell(`D${rowNum + 1}`).fill = LIGHT_RED
    }

    sheet.getCell(`E${rowNum + 1}`).value = '18:00'
    sheet.getCell(`E${rowNum + 1}`).border = { bottom: { style: 'thin' }, right: { style: 'thin' } }
  }

  setInfoHeader(sheet, countTimeMode, period, lunchBreakMode) {
    sheet.getCell('A1').value = 'Дата зоздания отчета'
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
