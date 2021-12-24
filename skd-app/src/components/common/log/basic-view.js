/**
 * Common component BasicLogView
 * @module components/common/log/basic-view
 * @see BasicLogView
 * @see LogView
 * @see LogAccordion
 */
import m from 'mithril'
import Localized from '../../../models/localiztion'

/**
 * Базовая компонента для компонент, отображающих состояние Log
 * @class BasicLogView
 * @alias BasicLogView
 * */
class BasicLogView {
  constructor() {
    this.localized_ = new Localized()
    this.icons = {
      warning: 'i.fas.fa-exclamation-triangle',
      error: 'i.fas.fa-exclamation-triangle',
      info: 'i.fas.fa-info-circle',
      success: 'i.fas.fa-check-circle',
    }
  }

  getIcon_(type) {
    return Object.keys(this.icons).some(key => key === type)
      ? m(this.icons[type], { style: { marginRight: '4px' } })
      : null
  }
}

export default BasicLogView
