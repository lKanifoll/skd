'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import StaffEdit from '../components/staff/staff-edit'

export default class EmployeeView {
  view() {
    return m('employee_view', [
      m(Navigation, { path: 'staff' }),
      m('br'),
      m('div', { class: 'container-fluid' }, m(StaffEdit)),
      m('br')
    ])
  }
}
