'use strict'
import m from 'mithril'
import AuthService from '../../services/auth'
import Util from '../../util'
import Status from '../status'
import { DateTime } from 'luxon'

export default class SystemSync {
  constructor() {
    this.status_ = new Status()
    this.slaveStage_ = 'STOPPED'
    this.syncMaster_ = ''
    this.slaveError_ = ''
    this.lastSlaveTs_ = ''
  }

  oncreate() {
    m.mount(document.getElementById('system_sync_status'), this.status_)

    this.statusTimer_ = setInterval(() => { this.checkSlaveStatus() }, 1000)
    this.checkSlaveStatus()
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
      this.slaveError_ = res.error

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

  onSlaveSyncData() {
    m.request({
      method: 'POST',
      url: '/api/v1/vpn/slave/sync/start',
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
    .catch(err => {
      if (err.status === 401) { return m.route.set('/login', { redirect: '/skd/cluster' })  }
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
    .catch(err => {
      if (err.status === 401) { return m.route.set('/login', { redirect: '/skd/cluster' })  }
      this.status_.error = `Ошибка при остановке синхронизации: ${err.message}`
      m.redraw()
    })
  }

  createSlaveStatus() {
    if (this.slaveError_) {
      return m('span.text-danger.font-weight-bold', `Ошибка синхронизации: ${this.slaveError_}` + this.lastSlaveTs_)
    }

    if (this.slaveStage_ === 'STOPPED') {
      if (this.lastSlaveTs_) {
        return m('span.text-success.font-weight-bold', 'Синхронизация успешно завершена c ' + this.syncMaster_ + this.lastSlaveTs_)
      }
      return 'Синхронизация не запущена'
    }

    return m('span.text-primary.font-weight-bold', 'Синхронизация: стадия ' + this.slaveStage_)
  }

  view() {
    return m('system_sync', [
      m('#system_sync_status'),
      m('.alert.alert-warning.text-center.mb-2', this.createSlaveStatus()),
      m('form.text-center', { onsubmit: event => { event.preventDefault(); this.onSlaveSyncData() } }, [
        this.slaveStage_ === 'STOPPED' ?
          m('button.btn.btn-outline-success.btn-circle-lg', {
            type: 'submit'
          }, 'Разрешить синхронизацию') :
          m('button.btn.btn-outline-danger.btn-circle-lg', {
            type: 'button',
            onclick: () => { this.onSlaveSyncStop() }
          }, 'Остановить синхронизацию'),
      ])
    ])
  }
}
