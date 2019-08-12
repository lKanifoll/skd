import m from 'mithril'
import AuthService from '../../services/auth'
import Util from '../../util'
import Status from '../status'

export default class SystemVpn {
  constructor() {
    this.members_ = []
    this.status_ = new Status()
    this.self_ = ''
  }

  oncreate() {
    // m.mount(document.getElementById('system_vpn_status'), this.status_)
    this.getVpnMembers()
  }

  getVpnMembers() {
    m.request({
      method: 'GET',
      url: '/api/v1/vpn/members',
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
    .then(res => {
      this.members_ = res.vpn_members
      this.self_ = res.self
      m.redraw()
    })
    .catch(err => {
      if (err.status === 401) { return m.route.set('/login') }
      this.status_.error = `Ошибка при загрузке списка контроллеров: ${err.message}`
      m.redraw()
    })
  }

  onSyncData(serial) {
    m.request({
      method: 'POST',
      url: '/api/v1/vpn/sync/' + serial,
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
    .then(() => {
    })
    .catch(err => {
      if (err.status === 401) { return m.route.set('/login') }
      this.status_.error = `Ошибка при загрузке списка контроллеров: ${err.message}`
      m.redraw()
    })
  }

  view() {
    return m('system_vpn', [
      m('#system_vpn_status'),
      m('table.table', [
        m('thead', [
          m('tr', m('th.text-center', { colspan: 3 }, 'Контроллеры в сети'))
        ]),
        m('tbody', [
          this.members_.map((serial, idx) => {
            const isSelf = serial === this.self_
            return m('tr', [
              m('th.align-middle', idx + 1),
              isSelf ?
                m('td.align-middle', m('i.fa.fa-home.text-success.mr-1'), serial):
                m('td.align-middle', serial),
              m('td.align-middle', m('button.btn.btn-sm.btn-outline-dark', {
                onclick: () => { this.onSyncData(serial) },
                disabled: isSelf
              }, 'Синхронизировать данные'))
            ])
          })
        ])
      ])
    ])
  }
}
