'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import TerritoryList from '../components/territory-list'

export default {
  view: () => {
    return m('territories_view', [
      m(Navigation, { path: 'territories' }),
      m('br'),
      m('div', { class: 'container' }, m(TerritoryList))
    ])
  }
}
