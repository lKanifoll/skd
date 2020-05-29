'use strict'
import m from 'mithril'
import SideMenuView from '../components/side-menu-view'
import AccessExport from '../components/reports/access-export'
import TimeTrackingExport from '../components/reports/time-tracking-export'
import TimeTrackingReport from '../components/reports/time-tracking-report'

export default class ReportsView extends SideMenuView {
  constructor(vnode) {
    super(vnode)
    this.basePath_ = 'reports'
  }

  oninit() {
    this.menus_ = [
      // { path: 'tt_report', name: 'Отчет событий зонального контроля', gen_vnode: () => m('.container-fluid', m(TimeTrackingReport)) },
      { path: 'tt_export', name: 'Экспорт и пердпросмотр событий зонального контроля', gen_vnode: () => m('.container-fluid', m(TimeTrackingExport)) },
      { path: 'access_export', name: 'Экспорт событий доступа', gen_vnode: () => m(AccessExport) },
    ]
  }
}
