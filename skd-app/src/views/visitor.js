import m from 'mithril'
import Navigation from '../components/navigation'
import VisitorEdit from '../components/visitor/visitor-edit'

export default class VisitorView {
  view() {
    return m('visitor_view', [
      m(Navigation, { path: 'visitors' }),
      m('br'),
      m('.container', m(VisitorEdit)),
      m('br')
    ])
  }
}
