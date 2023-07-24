import m from 'mithril'
import RoleManage from '../models/role-manage'
import SideMenuView from '../components/side-menu-view'
import AccessControlPlan from '../components/skd/access-control-plan/access-control-plan'

import AccessPointPage from '../components/access-point-v2/pages/access-point'

export default class SkdView extends SideMenuView {
  constructor(vnode) {
    super(vnode)
    this.basePath_ = 'skd'
  }

  oninit() {
    this.menus_ = new RoleManage().getSubMenu(this.basePath_).map(point => ({
      path: point.path,
      name: point.name,
      hidden: !!point.hidden,
      gen_vnode: () => (Array.isArray(point.component) ? point.component.map(block => m(block)) : m(point.component))
    }))
  }

  selectMenu() {
    if (!this.menus_.length) { m.route.set('/login') }

    const param = m.route.param('uuid')
    if (param) {
      return { path: `access_control_plans/${param}`, name: 'Графплан', gen_vnode: () => m(AccessControlPlan) }
    }
    const point = m.route.param('point')
    if (point) {
      return { path: `access_points/${point}`, name: 'Точка прохода', gen_vnode: () => m(AccessPointPage) }
    }
    const path = m.route.param('submenu')
    const menu = path ? this.menus_.find(item => item.path === path) : null

    return menu || this.menus_[0]
  }
}
