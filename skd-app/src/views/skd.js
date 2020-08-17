'use strict'
import m from 'mithril'
import SideMenuView from '../components/side-menu-view'
import SkdAuthUsers from '../components/skd/skd-auth-users'
import DeviceList from '../components/device/device-list'
import SkdControllerSearch from '../components/skd/skd-controller-search'
import SkdVpn from '../components/skd/skd-vpn'
import SkdDirectories from '../components/skd/skd-directories'
import SkdStaffProps from '../components/skd/skd-staff-props'
import AccessPointList from '../components/access-point/access-point-list'
import AuthService from '../services/auth'
import SkdNotifications from '../components/skd/skd-notifications'
import AccessPointsAutomation from '../components/skd/skd-ap-automations'
// import SkdR3 from '../components/skd/skd-r3'

export default class SkdView extends SideMenuView {
  constructor(vnode) {
    super(vnode)
    this.basePath_ = 'skd'
  }

  oninit() {
    if (AuthService.role === 'admin') {
      this.menus_ = [
        { path: 'cluster', name: 'Управление кластером', gen_vnode: () => m('div', m(SkdVpn), m('br'), m(SkdControllerSearch)) },
        { path: 'device_list', name: 'Карта устройств', gen_vnode: () => m('#device_list_container', m(DeviceList)) },
        { path: 'notifications', name: 'Оповещения и тревоги', gen_vnode: () => m(SkdNotifications) },
        { path: 'access_points', name: 'Точки прохода', gen_vnode: () => m('.container-fluid', m(AccessPointList)) },
        { path: 'access_points_automations', name: 'Автоматизация', gen_vnode: () => m(AccessPointsAutomation) },
        { path: 'directories', name: 'Справочники', gen_vnode: () => m(SkdDirectories) },
        { path: 'staff_properties', name: 'Поля персонала', gen_vnode: () => m(SkdStaffProps) },
        { path: 'auth_users', name: 'Профили входа', gen_vnode: () => m(SkdAuthUsers) },
        // { path: 'r3', name: 'Интеграция c R3', gen_vnode: () => m(SkdR3) }
      ]
    } else {
      this.menus_ = [
        { path: 'directories', name: 'Справочники', gen_vnode: () => m(SkdDirectories) },
        { path: 'staff_properties', name: 'Поля персонала', gen_vnode: () => m(SkdStaffProps) },
      ]
    }
  }
}
