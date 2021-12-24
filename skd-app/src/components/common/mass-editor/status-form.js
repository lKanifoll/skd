import m from 'mithril'
import Status from '../../status'
import Localized from '../../../models/localiztion'

export default class StatusForm {
  constructor() {
    this.localized_ = new Localized()
    this.status = new Status()
    this.formOptions = {}
  }

  startFormLoading() {
    this.formOptions.loading = true
    m.redraw()
  }

  stopFormLoading() {
    this.formOptions.loading = false
    m.redraw()
  }

  setError(err) {
    this.status.error = `${this.localized_.formError}: ${err.message}`
  }
}
