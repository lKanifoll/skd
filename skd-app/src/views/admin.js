'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import AdminInfo from '../components/admin/admin-info'
import AdminMenu from '../components/admin/admin-menu'
import AdminDirectories from '../components/admin/admin-directories'
import AdminUsers from '../components/admin/admin-users'
import AdminStaffProps from '../components/admin/admin-staff-pops'
import AdminNetwork from '../components/admin/admin-network'
import AdminDateTime from '../components/admin/admin-date-time'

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
      case 'network':
        submenu = m(AdminNetwork)
        path = 'network'
        break;
      case 'date_time':
        submenu = m(AdminDateTime)
        path = 'date_time'
        break;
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
