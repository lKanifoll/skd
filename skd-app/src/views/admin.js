'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import Admin from '../components/admin'

export default {
  view: () => {
    return m('admin_view', [
      m(Navigation, { path: 'admin' }),
      m('br'),
      m('.container', m(Admin))
    ])
  }
}
