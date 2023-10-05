import m from 'mithril'

import 'bootstrap'
import '../scss/custom.scss'

// eslint-disable-next-line import/no-extraneous-dependencies
import '@fortawesome/fontawesome-free/scss/fontawesome.scss'
// eslint-disable-next-line import/no-extraneous-dependencies
import '@fortawesome/fontawesome-free/scss/solid.scss'
// eslint-disable-next-line import/no-extraneous-dependencies
import '@fortawesome/fontawesome-free/scss/regular.scss'
// eslint-disable-next-line import/no-extraneous-dependencies
import '@fortawesome/fontawesome-free/scss/brands.scss'

import LoginView from './views/login'
import CardsView from './views/cards'
import CardView from './views/card'
import StaffView from './views/staff'
import VisitorsView from './views/visitors'
import EmployeeView from './views/employee'
import VisitorView from './views/visitor'
import AccessPointsView from './views/access-points'
import JournalView from './views/journal'
import SecurityView from './views/security-post'
import SchedulesView from './views/schedules'
import SchedulesCreateView from './views/schedules-create'
import ScheduleView from './views/schedule'
import AdminView from './views/admin'
import ControllerView from './views/controller'
import SkdView from './views/skd'
import HomePageView from './views/home-page'
import ShareVpnView from './views/share-vpn'
import ReportsView from './views/reports'
import AddressMapViewerView from './views/access-control-plan-viewer/address-map-viewer'
import AccessControlPlanViewerView from './views/access-control-plan-viewer/access-control-plan-viewer'
import MonitoringView from './views/monitoring'

m.route(document.body, '/', {
  '/': HomePageView,
  '/login': LoginView,
  '/cards': CardsView,
  '/cards/:submenu': CardsView,
  '/card/:code': CardView,
  '/staff': StaffView,
  '/visitors': VisitorsView,
  '/visitors/:submenu': VisitorsView,
  '/visitor/add': VisitorView,
  '/visitor/:uuid': VisitorView,
  '/staff/:submenu': StaffView,
  '/employee/add': EmployeeView,
  '/employee/:uuid': EmployeeView,
  '/access_points': AccessPointsView,
  '/skd_modules': AccessPointsView,
  '/journal': JournalView,
  '/security_post': SecurityView,
  '/schedules': SchedulesView,
  '/schedules/create': SchedulesCreateView,
  '/schedules/:uuid': ScheduleView,
  '/controller': ControllerView,
  '/controller/:submenu': ControllerView,
  '/skd': SkdView,
  '/skd/:submenu': SkdView,
  '/skd/access_control_plans/:uuid': SkdView,
  '/admin': AdminView,
  '/admin/:submenu': AdminView,
  '/admin/schedules/:uuid': AdminView,
  '/share_vpn/:connection_string': ShareVpnView,
  '/reports': ReportsView,
  '/reports/:submenu': ReportsView,
  '/access_control_plan_viewer': AddressMapViewerView,
  '/access_control_plan_viewer/:uuid': AccessControlPlanViewerView,
  '/monitoring': MonitoringView,
  '/monitoring/:submenu': MonitoringView,
})
