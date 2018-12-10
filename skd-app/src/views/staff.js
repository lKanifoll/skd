'use strict'
import m from 'mithril'
import StaffList from '../components/staff-list'
import StaffForm from '../components/staff-add'
import Navigation from '../components/navigation'

export default {
  view: () => {
    return m('staff_view', [
      m(Navigation, { path: 'staff' }),
      m('br'),
      m('div', { class: 'container' }, [
        m(StaffList),
        m('br'),
        m('br'),
        m(StaffForm)
      ])
    ])
  }
}
