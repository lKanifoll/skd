'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import StaffList from '../components/staff/staff-list'

export default {
  view: () => {
    return m('staff_view', [
      m(Navigation, { path: 'staff' }),
      m('br'),
      m('div', { class: 'container' }, m(StaffList))
    ])
  }
}
