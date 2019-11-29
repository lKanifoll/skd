'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import JournalExport from '../components/journal/journal-export'

export default {
  view: () => {
    return m('journal_export_view', [
      m(Navigation, { path: 'journal' }),
      m('br'),
      m('.container', m(JournalExport))
    ])
  }
}
