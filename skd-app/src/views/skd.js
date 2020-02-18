'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import SideMenu from '../components/side-menu'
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

let menus = []
export default class SkdView {
  oninit() {
    if (AuthService.role === 'admin') {
      menus = [
        { path: 'cluster', name: 'Управление кластером' },
        { path: 'device_list', name: 'Карта устройств' },
        { path: 'notifications', name: 'Оповещения и тревоги' },
        { path: 'access_points', name: 'Точки прохода' },
        { path: 'access_points_automations', name: 'Автоматизация точек прохода' },
        { path: 'staff_properties', name: 'Поля персонала' },
        { path: 'directories', name: 'Справочники' },
        { path: 'auth_users', name: 'Профили входа' },
      ]
    } else {
      menus = [
        { path: 'staff_properties', name: 'Поля персонала' },
        { path: 'directories', name: 'Справочники' },
      ]
    }
  }

  view() {
    let path, submenu

    if (AuthService.role !== 'admin') {
      submenu = m(SkdDirectories)
      path = 'directories'
    } else {
      submenu = m('div', m(SkdVpn), m('br'), m(SkdControllerSearch))
      path = 'cluster'
    }

    switch (m.route.param('submenu')) {
      case 'directories':
        submenu = m(SkdDirectories)
        path = 'directories'
        break
      case 'staff_properties':
        submenu = m(SkdStaffProps)
        path = 'staff_properties'
        break
      case 'access_points':
        submenu = m('.container-fluid', m(AccessPointList))
        path = 'access_points'
        break
      case 'device_list':
        submenu = m('#device_list_container', m(DeviceList))
        path = 'device_list'
        break
      case 'auth_users':
        submenu = m(SkdAuthUsers)
        path = 'auth_users'
        break
      case 'cluster':
        submenu = m('div', m(SkdVpn), m('br'), m(SkdControllerSearch))
        path = 'cluster'
        break
      case 'notifications':
        submenu = m(SkdNotifications)
        path = 'notifications'
        break
      case 'access_points_automations':
        submenu = m(AccessPointsAutomation)
        path = 'access_points_automations'
        break
    }

    return m('admin_view', [
      m(Navigation, { path: 'skd' }),
      m('.container-fluid', [
        m('.row', [
          m('.col-md-2.mb-2', m(SideMenu, { path: path, base_path: '/skd', menus })),
          m('.col-md-10', [
            m('br'),
            submenu
          ])
        ])
      ]),
      m('br')
    ])
  }
}
