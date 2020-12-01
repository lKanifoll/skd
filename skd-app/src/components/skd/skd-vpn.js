import m from 'mithril'
import { DateTime } from 'luxon'
import AuthService from '../../services/auth'
import Util from '../../utils/util'
import Status from '../status'
import ConfirmDialog from '../common/confirm-dialog'
import DeviceModel from '../../models/device'

export default class SystemVpn {
  constructor() {
    this.syncQueue_ = []
    this.members_ = []
    this.status_ = new Status()
    this.self_ = ''
    this.clear_config_ = false

    // Master
    this.statusTimer_ = null
    this.masterStage_ = 'STOPPED'
    this.masterProgress_ = 0
    this.masterError_ = ''
    this.syncSlave_ = ''
    this.lastMasterTs_ = ''

    // Slave
    this.slaveStage_ = 'STOPPED'
    this.syncMaster_ = ''
    this.slaveError_ = ''
    this.lastSlaveTs_ = ''
    this.slaveProgress_ = 0

    this.confirmDialog_ = null

    this.loadingVpnMembers_ = false
  }

  oncreate() {
    m.mount(document.getElementById('system_vpn_status'), this.status_)
    this.getVpnMembers()

    this.statusTimer_ = setInterval(() => { this.checkMasterStatus(); this.checkSlaveStatus() }, 1000)
  }

  onremove() {
    clearInterval(this.statusTimer_)
  }

  getVpnMembers() {
    this.loadingVpnMembers_ = true
    m.request({
      method: 'GET',
      url: '/api/v1/vpn/members',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(res => {
        this.members_ = res.vpn_members
        this.members_.sort((a, b) => (a.serial < b.serial ? -1 : 1))
        this.self_ = res.self
        this.loadingVpnMembers_ = false
        this.setupSyncQueue()
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/cluster' }); return }
        this.status_.error = `Ошибка при загрузке списка контроллеров: ${err.message}`
        this.loadingVpnMembers_ = false
        m.redraw()
      })
  }

  setupSyncQueue() {
    this.members_.forEach(member => {
      const idx = this.syncQueue_.findIndex(item => item.serial === member.serial)
      if (idx !== -1) {
        member.queue_index = idx
      } else {
        delete member.queue_index
      }
    })
  }

  checkMasterStatus() {
    m.request({
      method: 'GET',
      url: '/api/v1/vpn/master/status',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(res => {
        this.syncQueue_ = res.queue
        this.setupSyncQueue()

        this.masterStage_ = res.stage
        this.masterError_ = res.error
        this.syncSlave_ = res.controller
        this.masterProgress_ = res.progress

        if (res.controller && this.members_.find(member => member.serial === res.controller) === undefined) {
          this.members_.push({ serial: res.controller, address: '', online: true })
          this.members_.sort((a, b) => (a.serial < b.serial ? -1 : 1))
        }

        if (res.last_sync_end_timestamp_ms) {
          this.lastMasterTs_ = DateTime.fromMillis(res.last_sync_end_timestamp_ms).toFormat(' dd.MM.yyyy в HH:mm:ss')
        } else {
          this.lastMasterTs_ = ''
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
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(res => {
        this.slaveStage_ = res.stage
        this.syncMaster_ = res.controller
        this.slaveError_ = res.error
        this.slaveProgress_ = res.progress

        if (res.last_sync_end_timestamp_ms) {
          this.lastSlaveTs_ = DateTime.fromMillis(res.last_sync_end_timestamp_ms).toFormat(' dd.MM.yyyy в HH:mm:ss')
        } else {
          this.lastSlaveTs_ = ''
        }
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
      url: `/api/v1/vpn/master/sync/${serial}/queue`,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/cluster' }); return }
        this.status_.error = `Ошибка при запуске синхронизации: ${err.message}`
        m.redraw()
      })
  }

  onMasterSyncStop(serial) {
    m.request({
      method: 'POST',
      url: `/api/v1/vpn/master/sync/${serial}/dequeue`,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/cluster' }); return }
        this.status_.error = `Ошибка при остановке синхронизации: ${err.message}`
        m.redraw()
      })
  }

  onSlaveSyncStop() {
    m.request({
      method: 'POST',
      url: '/api/v1/vpn/slave/sync/stop',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/cluster' }); return }
        this.status_.error = `Ошибка при остановке синхронизации: ${err.message}`
        m.redraw()
      })
  }

  onDeleteFromVpn(serial) {
    m.request({
      method: 'DELETE',
      url: `/api/v1/vpn/${serial}`,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(async () => {
        this.members_ = this.members_.filter(item => item.serial !== serial)
        if (this.clear_config_) {
          this.clear_config_ = false
          const devices = await DeviceModel.loadByController(serial)
          devices.map(device => device.delete())
        }
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/cluster' }); return }
        this.status_.error = `Ошибка при удалении контроллера ${serial}: ${err.message}`
      })
  }

  createMasterStatus(member) {
    if (member.queue_index) {
      return m('span.font-weight-bold', `№${member.queue_index} в очереди на синхронизацию`)
    }

    if (this.syncSlave_ !== member.serial) {
      return ''
    }

    if (this.masterError_ && this.syncSlave_ === member.serial) {
      return m('span.text-danger.font-weight-bold', `Ошибка синхронизации: ${this.masterError_}${this.lastMasterTs_}`)
    }

    if (this.masterStage_ === 'STOPPED') {
      return m('span.text-success.font-weight-bold', `Синхронизация успешно завершена${this.lastMasterTs_}`)
    }

    return m('.progress', m('.progress-bar.progress-bar-striped.progress-bar-animated', {
      style: `width: ${this.masterProgress_}%`, role: 'progressbar'
    }, `${this.masterProgress_}% синхронизировано: стадия ${this.masterStage_}`))
  }

  createSlaveStatus() {
    if (this.slaveError_) {
      return m('span.text-danger.font-weight-bold', `Ошибка синхронизации: ${this.slaveError_}${this.lastSlaveTs_}`)
    }

    if (this.slaveStage_ === 'STOPPED') {
      if (this.lastSlaveTs_) {
        return m('span.text-success.font-weight-bold', `Синхронизация успешно завершена c ${this.syncMaster_}${this.lastSlaveTs_}`)
      }
      return ''
    }

    return m('.progress', m('.progress-bar.progress-bar-striped.progress-bar-animated', {
      style: `width: ${this.slaveProgress_}%`, role: 'progressbar'
    }, `${this.slaveProgress_}% синхронизировано: стадия ${this.slaveStage_}`))
  }

  createMasterButton(member) {
    if ((this.masterStage_ === 'STOPPED' || this.syncSlave_ !== member.serial) && !member.queue_index) {
      return m('button.btn.btn-sm.btn-outline-dark', {
        onclick: () => {
          m.mount(document.getElementById('confirm_dialog'), {
            view: () => m(ConfirmDialog, {
              question: `Все данные на контроллере ${member.serial} будут перезаписаны. Вы уверены, что хотите продолжить?`,
              id: `confirm_sync_${member.serial}`,
              on_confirm_cb: () => { this.onMasterSyncData(member.serial) }
            })
          })
        }
      }, 'Синхронизировать данные')
    }

    return m('button.btn.btn-sm.btn-outline-danger', {
      onclick: () => {
        m.mount(document.getElementById('confirm_dialog'), {
          view: () => m(ConfirmDialog, {
            question: 'Не все данные скопированы. Вы уверены, что хотите прервать синхронизацию?',
            id: `confirm_sync_stop_${member.serial}`,
            on_confirm_cb: () => { this.onMasterSyncStop(member.serial) }
          })
        })
      }
    }, member.queue_index ? 'Удалить из очереди на синхронизацию' : 'Остановить синхронизацию')
  }

  createSlaveButtons() {
    if (this.slaveStage_ === 'STOPPED') {
      return null
    }

    return m('button.btn.btn-sm.btn-outline-danger', {
      onclick: () => { this.onSlaveSyncStop() }
    }, 'Остановить синхронизацию')
  }

  view() {
    return [
      m('.card.shadow', [
        m('.card-header.d-flex.align-items-center.justify-content-between', [
          m('h4', 'Контроллеры в кластере'),
          m('button.btn.btn-outline-dark', { type: 'button', onclick: this.getVpnMembers.bind(this) }, this.loadingVpnMembers_ ? m('.spinner-grow.spinner-grow-sm') : m('i.fas.fa-sync-alt'))
        ]),
        m('.card-body.overflow-auto-x', [
          m('#system_vpn_status'),
          m('div', { style: 'min-width: 720px; margin: 0 -1.25rem; padding: 0 1.25rem' },
            m('table.table', [
              m('tbody', [
                this.members_.map((member, idx) => {
                  const isSelf = member.serial === this.self_
                  let cls = 'table-success'
                  if (!isSelf) { cls = !member.online ? 'table-danger' : '' }
                  return m('tr', { class: cls }, [
                    m('th.align-middle', idx + 1),
                    isSelf
                      ? [
                        m('td.align-middle', m('i.fas.fa-home.text-success')),
                        m('td.align-middle', m('a', { href: `${window.location.protocol}//${member.address}` }, member.address)),
                        m('td.align-middle', member.serial),
                        m('td.align-middle', { style: 'max-width: 600px' }, this.createSlaveStatus()),
                        m('td.align-middle', this.createSlaveButtons()),
                        m('td.align-middle')
                      ]
                      : [
                        m('td.align-middle', member.online ? m('i.fa.fa-circle.text-success') : m('.spinner-grow.spinner-grow-sm.text-danger')),
                        m('td.align-middle', m('a', { href: `${window.location.protocol}//${member.address}` }, member.address)),
                        m('td.align-middle', member.serial),
                        m('td.align-middle', { style: 'max-width: 600px' }, this.createMasterStatus(member)),
                        m('td.align-middle', this.createMasterButton(member)),
                        m('td.align-middle', m('button.btn.btn-sm.btn-outline-danger', {
                          onclick: () => {
                            m.mount(document.getElementById('confirm_dialog'), {
                              view: () => m(ConfirmDialog, {
                                question: `Контроллер ${member.serial} будет удалён из кластера. Продолжить?`,
                                id: `confirm_delete_${member.serial}`,
                                on_confirm_cb: () => { this.onDeleteFromVpn(member.serial) }
                              },
                              m('div.ml-4', [
                                m('input.custom-control-input', {
                                  type: 'checkbox',
                                  checked: this.clear_config_,
                                  disabled: this.masterStage_ !== 'STOPPED' || this.slaveStage_ !== 'STOPPED'
                                }),
                                m('label.custom-control-label.ml-3', {
                                  onclick: () => { this.clear_config_ = !this.clear_config_ },
                                  disabled: this.masterStage_ !== 'STOPPED' || this.slaveStage_ !== 'STOPPED'
                                }, 'Удалить всю информацию об этом контроллере из кластера')
                              ]))
                            })
                          },
                          disabled: this.masterStage_ !== 'STOPPED' || this.slaveStage_ !== 'STOPPED'
                        }, 'Удалить из кластера'))
                      ]
                  ])
                })
              ]) // tbody
            ])) // table
        ]) // card-body
      ]), // card

      m('#confirm_dialog')
    ]
  }
}
