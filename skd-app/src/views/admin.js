'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import AdminInfo from '../components/admin-info'
import AdminMenu from '../components/admin-menu'
import AdminDirectories from '../components/admin-directories'
import AdminUsers from '../components/admin-users'
import AdminStaffProps from '../components/admin-staff-pops'

export default {
  view: () => {
    let submenu
    let path
    switch (m.route.param('submenu')) {
      case 'directories':
        submenu = m(AdminDirectories)
        path = 'directories'
        break;
      case 'users':
        submenu = m(AdminUsers)
        path = 'users'
        break;
      case 'staff_properties':
        submenu = m(AdminStaffProps)
        path = 'staff_properties'
        break
      default: submenu = m(AdminInfo); path = 'info'
    }

    return m('admin_view', [
      m(Navigation, { path: 'admin' }),
      m('.container-fluid', [
        m('.row.flex-nowrap', [
          m('.col-2-auto.mb-2.bg-light', m(AdminMenu, { path: path })),
          m('.col-md-10', [
            m('br'),
            submenu
          ])
        ])
      ])
    ])
  }
}
