import m from 'mithril'
import BasicComponent from '../common/basic-component'

class TemporaryAccess extends BasicComponent {
  constructor() {
    super()
    this.componentName_ = 'tmp_access'
    this.componentPath_ = '/admin/tmp_access'
  }

  componentView() {
    return m('', 'hi!')
  }
}

export default TemporaryAccess
