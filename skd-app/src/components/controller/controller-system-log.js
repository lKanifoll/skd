'use strict'
import m from 'mithril'
import listener from '../../services/sse-listener'
import Status from '../status'
import { DateTime } from 'luxon'

export default class ControllerSystemLog {
  constructor() {
    this.status_ = new Status()
    this.logs_ = []
    this.listening_ = false
    this.cb_ = message => { this.onNewMessage(message) }
    this.errorCb_ = err => { this.onListenerError(err) }
    this.connectCb_ = () => { this.onListenerConnect() }
    this.maxLines_ = 2000
    this.level_ = 0

    this.onLeave_ = event => {
      if (this.listening_) {
        event.preventDefault()
        event.returnValue = 'Все полученные сообщения будут утеряны, вы уверены, что хотите уйти?'
        return 'Все полученные сообщения будут утеряны, вы уверены, что хотите уйти?'
      }
    }
  }

  oncreate() {
    m.mount(document.getElementById('system_log_status'), this.status_)
    listener.subscribe('error', this.errorCb_)
    listener.subscribe('connect', this.connectCb_)

    window.addEventListener('beforeunload', this.onLeave_)
  }

  onremove() {
    if (this.listening_) {
      listener.unsubscribe('log', this.cb_)
    }
    listener.unsubscribe('error', this.errorCb_)
    listener.unsubscribe('connect', this.connectCb_)

    window.removeEventListener('beforeunload', this.onLeave_)
  }

  onListenerConnect() {
    if (this.listening_) {
      this.status_.success = 'Соединение установлено'
    }
  }

  onListenerError(err) {
    if (this.listening_) {
      this.status_.error = err.message
    }
  }

  onNewMessage(message) {
    let color = ''
    if (message.indexOf('DEBUG') !== -1 || message.indexOf('VERBOSE') !== -1) {
      if (this.level_ > 0) { return }
    } else if (message.indexOf('INFO') !== -1) {
      color = 'table-primary'
      if (this.level_ > 1) { return }
    } else if (message.indexOf('WARN') !== -1) {
      color = 'table-warning'
    } else if (message.indexOf('ERROR') !== -1) {
      color = 'table-danger'
    }

    this.logs_.unshift({ color, message })
    if (this.logs_.length > this.maxLines_) { this.logs_.pop() }
    m.redraw()
  }

  onSaveLog() {
    if (!this.logs_.length) { return }

    const file = new Blob(this.logs_.reverse().map(log => log.message + '\r\n'), { type: 'text/html' })
    const a = document.getElementById('save_log_to_file')
    const url = URL.createObjectURL(file)
    a.setAttribute('href', url)
    const date = DateTime.local()
    a.setAttribute('download', `system_log__${date.toFormat('dd_MM_yyyy')}.txt`)
    a.click()
    window.setImmediate(() => { URL.revokeObjectURL(url) })
  }

  view() {
    return m('system_log', [
      m('#system_log_status'),
      m('nav.navbar.navbar-expand-lg.navbar-light.bg-light.mb-3', [
        m('.form-inline.my-2', [
          // Max lines
          m('select.custom-select.mr-1', {
            value: this.maxLines_,
            oninput: m.withAttr('value', value => this.maxLines_ = Number.parseInt(value, 10))
          }, [500, 1000, 2000, 5000, 10000].map(num => {
            return m('option', { value: num, selected: this.maxLines_ === num }, `Не более ${num} сообщений`)
          })),
          // Log level filter
          m('select.custom-select.mr-1', {
            value: this.level_,
            oninput: m.withAttr('value', value => this.level_ = Number.parseInt(value, 10))
          }, [
            m('option', { value: 0, selected: this.level_ === 0 }, 'Все сообщения'),
            m('option', { value: 1, selected: this.level_ === 1 }, 'Важные сообщения и ошибки'),
            m('option', { value: 2, selected: this.level_ === 2 }, 'Ошибки и предупреждения')
          ]),
          // Control buttons
          m('a#save_log_to_file', { style: 'display: none' }),
          this.listening_ ?
            m('button.btn.btn-outline-danger.mr-3', { onclick: () => { listener.unsubscribe('log', this.cb_); this.listening_ = false } }, m('i.fa.fa-power-off')) :
            m('button.btn.btn-outline-success.mr-3', { onclick: () => { listener.subscribe('log', this.cb_); this.listening_ = true } }, m('i.fa.fa-power-off')),
          m('button.btn.btn-outline-dark.mr-1', { onclick: () => { this.onSaveLog() } }, m('i.fa.fa-download')),
          m('button.btn.btn-outline-danger', { onclick: () => this.logs_ = [] }, m('i.fas.fa-trash-alt'))
        ])
      ]),
      m('table.table.table-sm.table-hover.table-striped', [
        m('tbody', [
          this.logs_.map((log, idx) => m('tr', { class: log.color }, [
            m('th', this.logs_.length - idx),
            m('td', log.message)
          ]))
        ])
      ]),
      this.listening_ ? m('#confirm_leave', { style: 'display: none' }) : m('')
    ]) // system_log
  }
}
