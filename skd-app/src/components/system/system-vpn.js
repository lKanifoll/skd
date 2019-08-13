import m from 'mithril'
import AuthService from '../../services/auth'
import Util from '../../util'
import Status from '../status'

export default class SystemVpn {
  constructor() {
    this.members_ = []
    this.status_ = new Status()
    this.self_ = ''

    // Master
    this.masterTimer_ = null
    this.masterStage_ = 'STOPPED'
    this.masterError_ = ''
    this.syncSlave_ = ''

    // Slave
    this.slaveStage_ = 'STOPPED'
    this.syncMaster_ = ''
  }

  oncreate() {
    m.mount(document.getElementById('system_vpn_status'), this.status_)
    this.getVpnMembers()

    this.masterTimer_ = setInterval(() => { this.checkMasterStatus(); this.checkSlaveStatus() }, 1000)
  }

  onremove() {
    clearInterval(this.masterTimer_)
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
      this.members_.sort()
      this.self_ = res.self
      m.redraw()
    })
    .catch(err => {
      if (err.status === 401) { return m.route.set('/login') }
      this.status_.error = `Ошибка при загрузке списка контроллеров: ${err.message}`
      m.redraw()
    })
  }

  checkMasterStatus() {
    m.request({
      method: 'GET',
      url: '/api/v1/vpn/master/status',
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
    .then(res => {
      this.masterStage_ = res.stage
      this.masterError_ = res.error
      this.syncSlave_ = res.controller

      if (res.controller && this.members_.find(serial => serial === res.controller) === undefined) {
        this.members_.push(res.controller)
        this.members_.sort()
      }
      m.redraw()
    })
    .catch(err => {
      if (err.status === 401) { return }
      this.status_.error = `Ошибка при получения статуса синхронизации: ${err.message}`
      m.redraw()
    })
  }

  checkSlaveStatus() {
    m.request({
      method: 'GET',
      url: '/api/v1/vpn/slave/status',
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
    .then(res => {
      this.slaveStage_ = res.stage
      this.syncMaster_ = res.controller
      m.redraw()
    })
    .catch(err => {
      if (err.status === 401) { return }
      this.status_.error = `Ошибка при получения статуса синхронизации: ${err.message}`
      m.redraw()
    })
  }

  onMasterSyncData(serial) {
    m.request({
      method: 'POST',
      url: '/api/v1/vpn/master/sync/' + serial + '/start',
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
    .then(() => {
    })
    .catch(err => {
      if (err.status === 401) { return m.route.set('/login')  }
      this.status_.error = `Ошибка при запуске синхронизации: ${err.message}`
      m.redraw()
    })
  }

  onMasterSyncStop(serial) {
    m.request({
      method: 'POST',
      url: '/api/v1/vpn/master/sync/' + serial + '/stop',
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
    .then(() => {
    })
    .catch(err => {
      if (err.status === 401) { return m.route.set('/login') }
      this.status_.error = `Ошибка при остановке синхронизации: ${err.message}`
      m.redraw()
    })
  }

  onSlaveSyncData() {
    m.request({
      method: 'POST',
      url: '/api/v1/vpn/slave/sync/start',
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
    .then(() => {
    })
    .catch(err => {
      if (err.status === 401) { return m.route.set('/login')  }
      this.status_.error = `Ошибка при запуске синхронизации: ${err.message}`
      m.redraw()
    })
  }

  onSlaveSyncStop() {
    m.request({
      method: 'POST',
      url: '/api/v1/vpn/slave/sync/stop',
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
    .then(() => {
    })
    .catch(err => {
      if (err.status === 401) { return m.route.set('/login')  }
      this.status_.error = `Ошибка при остановке синхронизации: ${err.message}`
      m.redraw()
    })
  }

  createMasterStatus(serial) {
    if (this.masterError_ && this.syncSlave_ === serial) {
      return m('span.text-danger', `Ошибка синхронизации: ${this.masterError_}`)
    }

    if (this.syncSlave_ !== serial || this.masterStage_ === 'STOPPED') {
      return 'Синхронизация не запущена'
    }

    return m('span.text-primary.font-weight-bold', 'Синхронизация: стадия ' + this.masterStage_)
  }

  createSlaveStatus() {
    if (this.slaveStage_ === 'STOPPED') {
      return 'Синхронизация не запущена'
    }

    return m('span.text-primary.font-weight-bold', 'Синхронизация: стадия ' + this.slaveStage_)
  }

  createMasterButton(serial) {
    if (this.masterStage_ === 'STOPPED' || this.syncSlave_ !== serial) {
      return m('button.btn.btn-sm.btn-outline-dark', {
        onclick: () => { this.onMasterSyncData(serial) }
      }, 'Синхронизировать данные')
    } else {
      return m('button.btn.btn-sm.btn-outline-danger', {
        onclick: () => { this.onMasterSyncStop(serial) }
      }, 'Остановить синхронизацию')
    }
  }

  createSlaveButtons() {
    if (this.slaveStage_ === 'STOPPED') {
      return m('button.btn.btn-sm.btn-outline-dark', {
        onclick: () => { this.onSlaveSyncData() }
      }, 'Разрешить синхронизацию')
    } else {
      return m('button.btn.btn-sm.btn-outline-danger', {
        onclick: () => { this.onSlaveSyncStop() }
      },  'Остановить синхронизацию')
    }
  }

  view() {
    return m('.container-fluid', [
      m('.card.shadow', [
        m('.card-header', m('h4.text-center', 'Контроллеры в кластере')),
        m('.card-body', [
          m('#system_vpn_status'),
          m('table.table', [
            m('tbody', [
              this.members_.map((serial, idx) => {
                const isSelf = serial === this.self_
                return m('tr', [
                  m('th.align-middle', idx + 1),
                  isSelf ? [
                      m('td.align-middle', m('i.fa.fa-home.text-success.mr-1'), serial),
                      m('td.align-middle', this.createSlaveStatus()),
                      m('td.align-middle', this.createSlaveButtons())
                    ]: [
                      m('td.align-middle', serial),
                      m('td.align-middle', this.createMasterStatus(serial)),
                      m('td.align-middle', this.createMasterButton(serial))
                    ]
                ])
              })
            ]) // tbody
          ]) // table
        ]) // card-body
      ]) // card
    ])
  }
}
