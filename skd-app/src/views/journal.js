'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import Journal from '../components/journal'

export default {
  view: () => {
    return m('journal_view', [
      m(Navigation, { path: 'journal' }),
      m('br'),
      m('div', { class: 'container-fluid' }, m(Journal))
    ])
  }
}
