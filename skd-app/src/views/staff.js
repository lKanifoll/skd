'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import StaffList from '../components/staff/staff-list'
import SideMenu from '../components/side-menu'
import StaffExport from '../components/staff/staff-export'

const menus = [
  { path: 'search', name: 'Поиск' },
  { path: 'export', name: 'Экспорт' }
]

export default {
  view() {
    let submenu
    let path
    switch (m.route.param('submenu')) {
      case 'search':
        submenu = m('.container-fluid', m(StaffList))
        path = 'search'
        break
      case 'export':
        submenu = m('.container-fluid', m(StaffExport))
        path = 'export'
        break
      default: submenu = m('.container-fluid', m(StaffList)); path = 'search'
    }

    return m('admin_view', [
      m(Navigation, { path: 'staff' }),
      m('.container-fluid', [
        m('.row', [
          m('.col-md-2.mb-2', m(SideMenu, { path: path, base_path: '/staff', menus })),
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
