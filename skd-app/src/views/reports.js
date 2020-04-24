'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import AccessExport from '../components/reports/access-export'
import TimeTrackingExport from '../components/reports/time-tracking-export'
import TimeTrackingReport from '../components/reports/time-tracking-report'
import SideMenu from '../components/side-menu'

const MENUS = [
  { path: 'access_export', name: 'Экспорт событий доступа' },
  { path: 'tt_export', name: 'Экспорт событий зонального контроля' },
  // { path: 'tt_report', name: 'Учет рабочего времени' },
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
      case 'tt_report':
        submenu = m('div', m(TimeTrackingReport))
        path = 'tt_report'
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
