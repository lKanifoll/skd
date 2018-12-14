'use strict'
import m from 'mithril'
import 'bootstrap'
import 'bootstrap/dist/css/bootstrap.min.css'
import CardsView from './views/cards'
import CardView from './views/card'
import StaffView from './views/staff'
import EmployeeView from './views/employee'
import StaffAdd from './views/staff-add'

m.route(document.body, '/cards', {
  '/cards': CardsView,
  '/cards/:code': CardView,
  '/staff': StaffView,
  '/staff/add': StaffAdd,
  '/staff/:uuid': EmployeeView
})
