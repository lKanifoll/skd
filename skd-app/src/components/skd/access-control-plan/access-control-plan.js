import m from 'mithril'
import BasicComponent from '../../common/basic-component'

class AccessControlPlan extends BasicComponent {
  constructor() {
    super()
    this.componentName_ = 'access_control_plan'
    this.componentPath_ = '/skd/access_control_plan/:uuid'
  }

  componentView() {
    return m('', 'Hi!!!!!111')
  }
}

export default AccessControlPlan
