'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import Journal from '../components/journal/journal'

export default {
  view: () => {
    return m('journal_view', [
      m(Navigation, { path: 'journal' }),
      m('br'),
      m('.container-fluid', m(Journal))
    ])
  }
}
