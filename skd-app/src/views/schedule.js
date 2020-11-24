import m from 'mithril'
import validator from 'validator'
import Navigation from '../components/navigation'
import ScheduleCreate from '../components/schedule/schedule-create'

export default {
  view: () => {
    const uuid = m.route.param('uuid')
    const editForm = uuid && validator.isUUID(uuid)

    return m('schedule_edit_view', [
      m(Navigation, { path: 'access_profile' }),
      m('br'),
      m('div', { class: 'container-fluid' }, m(ScheduleCreate, { edit_form: editForm }))
    ])
  }
}
