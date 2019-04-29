'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import SideMenu from '../components/side-menu'
import AdminDirectories from '../components/admin/admin-directories'
import AdminStaffProps from '../components/admin/admin-staff-pops'

const menus = [
  { path: 'directories', name: 'Справочники' },
  { path: 'staff_properties', name: 'Поля персонала' },
]

export default {
  view: () => {
    let submenu
    let path
    switch (m.route.param('submenu')) {
      case 'directories':
        submenu = m(AdminDirectories)
        path = 'directories'
        break;
      case 'staff_properties':
        submenu = m(AdminStaffProps)
        path = 'staff_properties'
        break
      default: submenu = m(AdminDirectories); path = 'directories'
    }

    return m('admin_view', [
      m(Navigation, { path: 'admin' }),
      m('.container-fluid', [
        m('.row', [
          m('.col-md-2.mb-2', m(SideMenu, { path: path, base_path: '/admin', menus })),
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
