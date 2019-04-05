'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import AccessProfileEdit from '../components/access-profile/access-profile-edit'

export default {
  view: () => {
    return m('access_profile_edit_view', [
      m(Navigation, { path: 'access_profile'} ),
      m('br'),
      m('div', { class: 'container '}, m(AccessProfileEdit)),
      m('br')
    ])
  }
}
