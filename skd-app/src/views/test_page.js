import m from 'mithril'
import Navigation from '../components/navigation'
import componentTestPage from '../components/testPage/component-test-page'

export default {
  view: () => m('testPage', [
    m(Navigation, { path: 'test_page' }),
    m('br'),
    m('.container-fluid', m(componentTestPage))
  ])
}
