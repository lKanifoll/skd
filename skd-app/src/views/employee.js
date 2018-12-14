'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import StaffEdit from '../components/staff-edit'

export default class EmployeeView {
  view() {
    return m('person_view', [
      m(Navigation),
      m('br'),
      m('div', { class: 'container' }, m(StaffEdit)),
    ])
  }
}
