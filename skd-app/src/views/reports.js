'use strict'
import m from 'mithril'
import SideMenuView from '../components/side-menu-view'
import AccessExport from '../components/reports/access-export'
import TimeTrackingExport from '../components/reports/time-tracking-export'
import DailyTtReport from '../components/reports/daily-tt-report'
import PeriodTtReport from '../components/reports/period-tt-report'
import TtReportConfigs from '../components/reports/tt-report-configs'

export default class ReportsView extends SideMenuView {
  constructor(vnode) {
    super(vnode)
    this.basePath_ = 'reports'
  }

  oninit() {
    this.menus_ = [
      { path: 'tt_report_configs', name: 'Настройки отчётов УРВ', gen_vnode: () => m('.container-fluid', m(TtReportConfigs)) },
      { path: 'period_tt_report', name: 'Отчёт УРВ за период', gen_vnode: () => m('.container-fluid', m(PeriodTtReport)) },
      { path: 'daily_tt_report', name: 'Дневной отчёт УРВ', gen_vnode: () => m('.container-fluid', m(DailyTtReport)) },
      { path: 'tt_export', name: 'Настройка экспорта данных УРВ', gen_vnode: () => m('.container-fluid', m(TimeTrackingExport)) },
      { path: 'access_export', name: 'Экспорт событий доступа', gen_vnode: () => m(AccessExport) }
    ]
  }
}
