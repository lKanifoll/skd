const LIGHT_GREY = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'D3D3D3' }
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
