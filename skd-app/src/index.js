'use strict'
import m from 'mithril'
import 'bootstrap/dist/css/bootstrap.min.css'
import CardsView from './views/cards'
import CardView from './views/card'
import StaffView from './views/staff'
import EmployeeView from './views/employee'

m.route(document.body, '/cards', {
  '/cards': CardsView,
  '/cards/:code': CardView,
  '/staff': StaffView,
  '/staff/:uuid': EmployeeView
})
