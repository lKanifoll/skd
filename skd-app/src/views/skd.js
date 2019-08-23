'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import SideMenu from '../components/side-menu'
import SystemAuthUsers from '../components/system/system-auth-users'
import DeviceList from '../components/device/device-list'
import SystemControllerSearch from '../components/system/system-controller-search'
import SystemVpn from '../components/system/system-vpn'
import AdminDirectories from '../components/admin/admin-directories'
import AdminStaffProps from '../components/admin/admin-staff-pops'
import AccessPointList from '../components/access-point/access-point-list'
import AuthService from '../services/auth'

let menus = []
export default class SkdView {
  oninit() {
    if (AuthService.role === 'admin') {
      menus = [
        { path: 'directories', name: 'Справочники' },
        { path: 'staff_properties', name: 'Поля персонала' },
        { path: 'access_points', name: 'Точки прохода' },
        { path: 'device_list', name: 'Устройства' },
        { path: 'auth_users', name: 'Профили входа' },
        { path: 'controller_search', name: 'Управление кластером' },
      ]
    } else {
      menus = [
        { path: 'directories', name: 'Справочники' },
        { path: 'staff_properties', name: 'Поля персонала' },
      ]
    }
  }

  view() {
    let submenu
    let path
    switch (m.route.param('submenu')) {
      case 'directories':
        submenu = m(AdminDirectories)
        path = 'directories'
        break
      case 'staff_properties':
        submenu = m(AdminStaffProps)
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
        submenu = m(SystemAuthUsers)
        path = 'auth_users'
        break
      case 'controller_search':
        submenu = m('div', m(SystemVpn), m('br'), m(SystemControllerSearch))
        path = 'controller_search'
        break
      default: submenu = m(AdminDirectories); path = 'directories'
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
