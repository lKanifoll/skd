'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import AccessPointAdd from '../components/access-point/access-point-add'

export default {
  view: () => {
    return m('access_point_add_view', [
      m(Navigation, { path: 'access_point' }),
      m('br'),
      m('div', { class: 'container' }, m(AccessPointAdd))
    ])
  }
}
