'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import AccessExport from '../components/reports/access-export'
import TimeTrackingExport from '../components/reports/time-tracking-export'
import SideMenu from '../components/side-menu'

const MENUS = [
  { path: 'access_export', name: 'Экспорт событий доступа' },
  { path: 'tt_export', name: 'Экспорт событий зонального контроля' },
]

export default class ReportsView {
  view() {
    let submenu = m('.container', m(AccessExport))
    let path = 'access_export'

    switch (m.route.param('submenu')) {
      case 'tt_export':
        submenu = m('.container-fluid', m(TimeTrackingExport))
        path = 'tt_export'
        break;
    }

    return m('admin_view', [
      m(Navigation, { path: 'reports' }),
      m('.container-fluid', [
        m('.row', [
          m('.col-md-2.mb-2', m(SideMenu, { path: path, base_path: '/reports', menus: MENUS })),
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
