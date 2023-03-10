import m from 'mithril'
import AccessControlPlan from '../skd/access-control-plan/access-control-plan'

class AccessControlPlanViewer extends AccessControlPlan {
  constructor() {
    super()

    this.componentName_ = 'access_control_plan_viewer'
    this.pathPrefix_ = ''
    this.isEditable_ = false
    this.isMenuOpened_ = m.route.param('isMenuOpened_') || false
    this.componentPath_ = `/${this.pathPrefix_}${this.componentName_}/${this.planUuid_}`
  }
}

export default AccessControlPlanViewer
