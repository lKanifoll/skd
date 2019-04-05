'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import ScheduleList from '../components/schedule/schedule-list'

export default {
  view: () => {
    return m('schedules_list_view', [
      m(Navigation, { path: 'access_profile' }),
      m('br'),
      m('div', { class: 'container' }, m(ScheduleList))
    ])
  }
}
