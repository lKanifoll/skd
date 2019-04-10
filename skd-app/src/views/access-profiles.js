'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import AccessProfileList from '../components/access-profile/access-profile-list'

export default {
  view: () => {
    return m('access_profiles_view', [
      m(Navigation, { path: 'access_profile' }),
      m('br'),
      m('div', { class: 'container' }, m(AccessProfileList))
    ])
  }
}
