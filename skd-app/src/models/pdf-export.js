import BasicModel from './basic-model'

class pdfExport extends BasicModel {
  constructor(data) {
    super(data)
    this.exportData = null
  }

  resultCb_() {
    const doc = {}
    return doc
  }
} export default pdfExport
