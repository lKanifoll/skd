import m from 'mithril'
import Navigation from '../components/navigation'
import SecurityPost from '../components/security-post/security-post'

export default {
  view: () => m('securityPost', [
    m(Navigation, { path: 'security_post' }),
    m('br'),
    m('.container-fluid', m(SecurityPost))
  ])
}
