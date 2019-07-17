'use strict'
import m from 'mithril'
import ShareVpn from '../components/share_vpn'
import Navigation from '../components/navigation'

export default class ShareVpnView {
  view() {
    return m('share_vpn_view', [
      m(Navigation),
      m('br'),
      m('.container', m(ShareVpn)),
      m('br')
    ])
  }
}
