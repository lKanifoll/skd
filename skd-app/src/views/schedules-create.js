'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import ScheduleCreate from '../components/schedule/schedule-create'

export default {
  view: () => {
    return m('schedule_create_view', [
      m(Navigation, { path: 'access_profile' }),
      m('br'),
      m('div', { class: 'container-fluid' }, m(ScheduleCreate, { edit_form: false }))
    ])
  }
}
