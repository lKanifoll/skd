'use strict'
import m from 'mithril'
import 'bootstrap'
import '../scss/custom.scss'
import LoginView from './views/login'
import CardsView from './views/cards'
import CardView from './views/card'
import StaffView from './views/staff'
import EmployeeView from './views/employee'
import StaffAddView from './views/staff-add'
import DevicesView from './views/devices'
import AccessPointsView from './views/access-points'
import AccessPointsAddView from './views/access-points-add'
import AccessProfilesView from './views/access-profiles'
import AccessProfilesCreateView from './views/access-profiles-create'
import AccessProfileEditView from './views/access-profile-edit'
import TerritoriesView from './views/territories'
import JournalView from './views/journal'
import SchedulesView from './views/schedules'
import SchedulesCreateView from './views/schedules-create'
import ScheduleView from './views/schedule'
import AdminView from './views/admin'
import SystemView from './views/system'
import DeviceSearchView from './views/devices-search'

m.route(document.body, '/cards', {
  '/login': LoginView,
  '/cards': CardsView,
  '/cards/:code': CardView,
  '/staff': StaffView,
  '/staff/add': StaffAddView,
  '/staff/:uuid': EmployeeView,
  '/devices/search': DeviceSearchView,
  '/devices': DevicesView,
  '/access_points': AccessPointsView,
  '/access_points/add': AccessPointsAddView,
  '/access_profiles/create': AccessProfilesCreateView,
  '/access_profiles/:uuid': AccessProfileEditView,
  '/access_profiles': AccessProfilesView,
  '/territories': TerritoriesView,
  '/journal': JournalView,
  '/schedules': SchedulesView,
  '/schedules/create': SchedulesCreateView,
  '/schedules/:uuid': ScheduleView,
  '/system': SystemView,
  '/system/:submenu': SystemView,
  '/admin': AdminView,
  '/admin/:submenu': AdminView
})
