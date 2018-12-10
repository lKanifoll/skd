'use strict'
import m from 'mithril'
import CardsView from './views/cards'
import StaffView from './views/staff'
import EmployeeView from './views/employee'

m.route(document.body, '/cards', {
  '/cards': CardsView,
  '/staff': StaffView,
  '/staff/:uuid': EmployeeView
})
