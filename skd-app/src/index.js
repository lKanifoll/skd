'use strict'
import m from 'mithril'
import 'bootstrap'
import '../scss/custom.scss'

import { library, dom, config } from '@fortawesome/fontawesome-svg-core'
import { fas } from '@fortawesome/free-solid-svg-icons'
import { far } from '@fortawesome/free-regular-svg-icons'
import { fab } from '@fortawesome/free-brands-svg-icons'

import LoginView from './views/login'
import CardsView from './views/cards'
import CardView from './views/card'
import StaffView from './views/staff'
import EmployeeView from './views/employee'
import AccessPointsView from './views/access-points'
import TerritoriesView from './views/territories'
import JournalView from './views/journal'
import SchedulesView from './views/schedules'
import SchedulesCreateView from './views/schedules-create'
import ScheduleView from './views/schedule'
import AdminView from './views/admin'
import ControllerView from './views/controller'
import SkdView from './views/skd'
import HomePageView from './views/home-page'
import ShareVpnView from './views/share-vpn'

library.add(fas, far, fab)
config.autoReplaceSvg = 'nest'
dom.watch()

m.route(document.body, '/', {
  '/': HomePageView,
  '/login': LoginView,
  '/cards': CardsView,
  '/cards/:submenu': CardsView,
  '/card/:code': CardView,
  '/staff': StaffView,
  '/staff/:submenu': StaffView,
  '/employee/add': EmployeeView,
  '/employee/:uuid': EmployeeView,
  '/access_points': AccessPointsView,
  '/territories': TerritoriesView,
  '/journal': JournalView,
  '/schedules': SchedulesView,
  '/schedules/create': SchedulesCreateView,
  '/schedules/:uuid': ScheduleView,
  '/controller': ControllerView,
  '/controller/:submenu': ControllerView,
  '/skd': SkdView,
  '/skd/:submenu': SkdView,
  '/admin': AdminView,
  '/admin/:submenu': AdminView,
  '/admin/schedules/:uuid': AdminView,
  '/share_vpn/:connection_string': ShareVpnView
})
