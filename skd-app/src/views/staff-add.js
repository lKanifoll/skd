'user strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import StaffAdd from '../components/staff/staff-add'

export default class StaffAddView {
  view() {
    return m('staff_add_view', [
      m(Navigation, { path: 'staff' }),
      m('br'),
      m('div', { class: 'container-fluid' }, m(StaffAdd)),
      m('br')
    ])
  }
}
