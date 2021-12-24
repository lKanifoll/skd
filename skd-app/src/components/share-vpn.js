import m from 'mithril'
import AuthService from '../services/auth'
import Util from '../utils/util'
import Status from './status'
import Localized from '../models/localiztion'

export default class ShareVpn {
  constructor() {
    this.localized_ = new Localized()
    this.connString_ = ''
    this.status_ = new Status()
    this.connStatus_ = ''
    this.connError_ = ''
    this.timer_ = null
    this.connecting_ = false
  }

  oninit() {
    this.connString_ = m.route.param('connection_string')
  }

  oncreate() {
    m.mount(document.getElementById('share_vpn_status'), this.status_)
    this.checkStatus()
  }

  onremove() {
    clearInterval(this.timer_)
    this.timer_ = null
  }

  checkStatus() {
    m.request({
      method: 'GET',
      url: '/api/v1/share_vpn/status',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(res => {
        this.connStatus_ = res.status
        if (res.error_status) {
          this.status_.error = `${this.localized_.statusErrorConnect}: ${res.error_status}`
          clearInterval(this.timer_)
          this.timer_ = null
          m.redraw()
          return
        }

        if (this.connStatus_ === 'CONNECTED') {
          if (this.connecting_) { this.status_.success = this.localized_.shareVpnConnectToClusterSucces }
          clearInterval(this.timer_)
          this.timer_ = null
          m.redraw()
        } else if (this.connStatus_ === 'DISCONNECTED') {
          clearInterval(this.timer_)
          this.timer_ = null
          m.redraw()
        } else if (this.connStatus_ === 'CONNECTING') {
          if (this.timer_ === null) {
            this.timer_ = setInterval(() => this.checkStatus(), 2000)
          }
        }
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: `/share_vpn/${this.connString_}` }); return }
        this.status_.error = `${this.localized_.shareVpnErrorStatusConnectToCluster}: ${err.message}`
        m.redraw()
      })
  }

  onConnectToVpn() {
    this.connStatus_ = 'CONNECTING'
    m.request({
      method: 'POST',
      url: '/api/v1/share_vpn',
      data: { connection_string: this.connString_ },
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => {
        this.connecting_ = true
        this.timer_ = setInterval(() => this.checkStatus(), 2000)
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: `/share_vpn/${this.connString_}` }); return }
        this.status_.error = `${this.localized_.shareVpnErrorConnectToCluster}: ${err.message}`
        this.connStatus_ = 'DISCONNECTED'
        m.redraw()
      })
  }

  view() {
    return m('share_vpn', [
      m('#share_vpn_status'),
      this.connStatus_ === 'CONNECTING'
        ? m('button.btn.btn-block.btn-outline-warning', { disabled: true }, m('.spinner-grow'))
        : [
          this.connStatus_ !== 'DISCONNECTED' && !this.connecting_
            ? m('.alert.alert-warning', { role: 'alert' }, this.localized_.shareVpnAlertDialog)
            : null,
          m('button.btn.btn-block.btn-outline-warning', {
            onclick: () => { this.onConnectToVpn() },
            disabled: this.connStatus_ === ''
          }, this.localized_.shareVpnButtonToCluster)
        ]
    ])
  }
}
