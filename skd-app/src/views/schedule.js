'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import ScheduleCreate from '../components/schedule/schedule-create'
import validator from 'validator'

export default {
  view: () => {
    const uuid = m.route.param('uuid')
    let editForm = false
    if (uuid && validator.isUUID(uuid)) {
      editForm = true
    }

    return m('schedule_edit_view', [
      m(Navigation, { path: 'access_profile' }),
      m('br'),
      m('div', { class: 'container-fluid' }, m(ScheduleCreate, { edit_form: editForm }))
    ])
  }
}
