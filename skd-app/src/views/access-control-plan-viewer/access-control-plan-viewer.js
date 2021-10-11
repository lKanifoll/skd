import m from 'mithril'
import Navigation from '../../components/navigation'
import AccessControlPlanViewer from '../../components/access-control-plan-viewer/access-control-plan-viewer'

export default {
  view: () => {
    const uuid = m.route.param('uuid')
    const path = `access_control_plan_viewer/${uuid}`

    return m('access_control_plan_viewer', [
      m(Navigation, { path }),
      m('br'),
      m('.container-fluid', m(AccessControlPlanViewer))
    ])
  }
}
