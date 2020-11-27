import m from 'mithril'
import Navigation from '../components/navigation'
import Login from '../components/login'

export default {
  view: () => m('login', [
    m(Navigation, { path: 'login' }),
    m('br'),
    m('.container', m(Login))
  ])
}
