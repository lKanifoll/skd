import m from 'mithril'
import RoleManage from '../models/role-manage'
import SideMenuView from '../components/side-menu-view'
import ScheduleCreate from '../components/schedule/schedule-create'

export default class AdminView extends SideMenuView {
  constructor(vnode) {
    super(vnode)
    this.basePath_ = 'admin'
    this.scheduleEditMenu_ = { path: 'schedules', name: 'Расписания', gen_vnode: () => m(ScheduleCreate, { edit_form: true }) }
    this.scheduleCreateMenu_ = { path: 'schedules_create', name: 'Расписания', gen_vnode: () => m(ScheduleCreate) }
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
    if (m.route.param('uuid')) {
      return this.scheduleEditMenu_
    }

    switch (m.route.param('submenu')) {
      case 'schedules': return this.menus_[1]
      case 'schedule_create': return this.scheduleCreateMenu_
      case 'tmp_access': return this.menus_.find(menu => menu.path === 'tmp_access')
      default: return this.menus_[0]
    }
  }
}
