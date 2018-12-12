'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import EmployeeEdit from '../components/employee-edit'

export default class PersonView {
  view() {
    return m('person_view', [
      m(Navigation),
      m('br'),
      m('div', { class: 'container' }, m(EmployeeEdit)),
    ])
  }
}
