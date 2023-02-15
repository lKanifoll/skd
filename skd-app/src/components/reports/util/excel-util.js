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
} export default ExcelUtil
