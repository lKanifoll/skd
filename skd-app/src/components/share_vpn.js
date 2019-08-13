'use strict'
import m from 'mithril'
import AuthService from '../services/auth'
import Util from '../util'
import Status from './status'

export default class ShareVpn {
  constructor() {
    this.connString_ = ''
    this.status_ = new Status()
    this.connStatus_ = 'DISCONNECTED'
    this.connError_ = ''
    this.timer_ = null
  }

  oninit() {
    this.connString_ = m.route.param('connection_string')
  }

  oncreate() {
    m.mount(document.getElementById('share_vpn_status'), this.status_)
  }

  onremove() {
    clearInterval(this.timer_)
    this.timer_ = null
  }

  checkStatus() {
    m.request({
      method: 'GET',
      url: '/api/v1/share_vpn/status',
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(res => {
        this.connStatus_ = res.status
        if (res.error_status) {
          this.status_.error = `Ошибка подключения: ${res.error_status}`
          clearInterval(this.timer_)
          this.timer_ = null
          m.redraw()
          return
        }

        if (this.connStatus_ === 'CONNECTED') {
          this.status_.success = 'Контроллер успешно подключён к кластеру'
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
        if (err.status === 401) { return m.route.set('/login', { redirect: '/share_vpn/' + this.connString_ }) }
        this.status_.error = `Ошибка при запросе статуса подключения к кластеру: ${err.message}`
        m.redraw()
      })
  }

  onConnectToVpn() {
    this.connStatus_ = 'CONNECTING'
    m.request({
      method: 'POST',
      url: '/api/v1/share_vpn',
      data: { connection_string: this.connString_ },
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => {
        this.timer_ = setInterval(() => this.checkStatus(), 2000)
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/share_vpn/' + this.connString_ }) }
        err.status === 409 ?
          this.status_.error = `Ошибка при подключении к кластеру: Контроллер уже подключён к другому кластеру` :
          this.status_.error = `Ошибка при подключении к кластеру: ${err.message}`
        this.connStatus_ = 'DISCONNECTED'
        m.redraw()
      })
  }

  view() {
    return m('share_vpn', [
      m('#share_vpn_status'),
      this.connStatus_ === 'CONNECTING' ?
        m('button.btn.btn-block.btn-outline-warning', { disabled: true }, m('.spinner-grow')) :
        m('button.btn.btn-block.btn-outline-warning', {
          onclick: () => { this.onConnectToVpn() },
          disabled: this.connStatus_ !== 'DISCONNECTED'
        }, 'Подключиться к VPN сети')
    ])
  }
}
