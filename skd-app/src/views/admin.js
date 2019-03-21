'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import AdminInfo from '../components/admin-info'
import AdminMenu from '../components/admin-menu'
import AdminDirectories from '../components/admin-directories'
import AdminUsers from '../components/admin-users'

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
      default: submenu = m(AdminInfo); path = 'info'
    }

    return m('admin_view', [
      m(Navigation, { path: 'admin' }),
      m('br'),
      m('.container-fluid', [
        m('.row', [
          m('.col-sm-2.mb-2', m(AdminMenu, { path: path })),
          m('.col-md-10', submenu)
        ])
      ])
    ])
  }
}
