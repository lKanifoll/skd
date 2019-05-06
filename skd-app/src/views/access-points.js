'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import AccessPointList from '../components/access-point/access-point-list'

export default {
  view: () => {
    return m('access_point_view', [
      m(Navigation, { path: 'access_points' }),
      m('br'),
      m('.container-fluid', m(AccessPointList)),
      m('br')
    ])
  }
}
