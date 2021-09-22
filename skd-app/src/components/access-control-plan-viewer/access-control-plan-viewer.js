import AccessControlPlan from '../skd/access-control-plan/access-control-plan'

class AccessControlPlanViewer extends AccessControlPlan {
  constructor() {
    super()
    this.componentName_ = 'access_control_plan_viewer'
    this.componentPath_ = `/access_control_plan_viewer/${this.planUuid_}`
    this.isEditable_ = false
  }
}

export default AccessControlPlanViewer
