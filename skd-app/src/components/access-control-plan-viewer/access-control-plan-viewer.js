import AccessControlPlan from '../skd/access-control-plan/access-control-plan'

class AccessControlPlanViewer extends AccessControlPlan {
  constructor() {
    super()

    this.componentName_ = 'access_control_plan_viewer'
    this.pathPrefix_ = ''
    this.isEditable_ = false
    this.isMenuOpened_ = false

    // this.setConstructor() #debug тест на лишний код
  }
}

export default AccessControlPlanViewer
