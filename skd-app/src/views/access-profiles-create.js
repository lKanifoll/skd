'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import AccessProfileCreate from '../components/access-profile/access-profile-create'

export default {
  view: () => {
    return m('profiles_add_view', [
      m(Navigation, { path: 'access_profile' }),
      m('br'),
      m('div', { class: 'container' }, m(AccessProfileCreate))
    ])
  }
}
