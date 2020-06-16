'use strict'
import m from 'mithril'
import SideMenuView from '../components/side-menu-view'
import ScheduleList from '../components/schedule/schedule-list'
import ScheduleCreate from '../components/schedule/schedule-create'
import AccessProfileList from '../components/access-profile/access-profile-list'

export default class AdminView extends SideMenuView {
  constructor(vnode) {
    super(vnode)
    this.basePath_ = 'admin'
    this.scheduleEditMenu_ = { path: 'schedules', name: 'Расписания', gen_vnode: () => m(ScheduleCreate, { edit_form: true }) }
    this.scheduleCreateMenu_ = { path: 'schedules_create', name: 'Расписания', gen_vnode: () => m(ScheduleCreate) }
  }

  oninit() {
    this.menus_ = [
      { path: 'access_profiles', name: 'Профили доступа', gen_vnode: () => m(AccessProfileList) },
      { path: 'schedules', name: 'Расписания', gen_vnode: () => m('.container', m(ScheduleList)) }
    ]
  }

  selectMenu() {
    if (m.route.param('uuid')) {
      return this.scheduleEditMenu_
    } else {
      switch (m.route.param('submenu')) {
        case 'schedules': return this.menus_[1]
        case 'schedule_create': return this.scheduleCreateMenu_
        default: return this.menus_[0]
      }
    }
  }
}
