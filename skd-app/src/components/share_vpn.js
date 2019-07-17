'use strict'
import m from 'mithril'
import AuthService from '../services/auth'
import Util from '../util'
import Status from './status'

export default class ShareVpn {
  constructor() {
    this.connString_ = ''
    this.status_ = new Status()
    this.connected_ = false
  }

  oninit() {
    this.connString_ = m.route.param('connection_string')
  }

  oncreate() {
    m.mount(document.getElementById('share_vpn_status'), this.status_)
  }

  onConnectToVpn() {
    m.request({
      method: 'POST',
      url: '/api/v1/share_vpn',
      data: { connection_string: this.connString_ },
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => {
        this.status_.success = 'Контроллер успешно подключён к VPN сети'
        this.connected_ = true
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/share_vpn/' + this.connString_ }) }
        this.status_.error = `Ошибка при добавлении подключении к VPN: ${err.message}`
        m.redraw()
      })
  }

  view() {
    return m('share_vpn', [
      m('#share_vpn_status'),
      m('button.btn.btn-block.btn-outline-warning', {
        onclick: () => { this.onConnectToVpn() },
        disabled: this.connected_
      }, 'Подключиться к VPN сети')
    ])
  }
}
