import m from 'mithril'
import { DateTime } from 'luxon'
import listener from '../../services/sse-listener'
import AuthService from '../../services/auth'
import Util from '../../utils/util'
import Status from '../status'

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

      return undefined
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

    const file = new Blob(this.logs_.reverse().map(log => `${log.message}\r\n`), { type: 'text/html' })
    const a = document.getElementById('save_log_to_file')
    const url = URL.createObjectURL(file)
    a.setAttribute('href', url)
    const date = DateTime.local()
    a.setAttribute('download', `system_log__${date.toFormat('dd_MM_yyyy')}.txt`)
    a.click()
    window.setImmediate(() => { URL.revokeObjectURL(url) })
  }

  loadErrorLogs() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/error_logger',
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(logs => {
          resolve(logs)
        })
        .catch(err => {
          reject(err)
        })
    })
  }

  async onSaveErrorLog() {
    const logs = await this.loadErrorLogs()
    const file = new Blob(logs.reverse().map(log => `${log}\r\n`), { type: 'text/html' })
    const a = document.getElementById('save_log_to_file')
    const url = URL.createObjectURL(file)
    a.setAttribute('href', url)
    const date = DateTime.local()
    a.setAttribute('download', `error_log__${date.toFormat('dd_MM_yyyy')}.txt`)
    a.click()
    window.setImmediate(() => { URL.revokeObjectURL(url) })
  }

  view() {
    return m('.row', m('.col-12#system_log', [
      m('#system_log_status'),
      m('nav.navbar.sticky-top.bg-light.shadow-sm', [
        m('.form-row', [
          m('.col-md.col-lg-auto', [
            m('.form-row.mb-2.mb-md-0', [
              m('.col-10.col-lg-auto.d-md-flex', [
                // Max lines
                m('select.custom-select.mr-0.mr-md-1.mb-2.mb-md-0', {
                  value: this.maxLines_,
                  oninput: m.withAttr('value', value => { this.maxLines_ = Number.parseInt(value, 10) })
                }, [500, 1000, 2000, 5000, 10000].map(num => m('option', { value: num, selected: this.maxLines_ === num }, `Не более ${num} сообщений`))),
                // Log level filter
                m('select.custom-select', {
                  value: this.level_,
                  oninput: m.withAttr('value', value => { this.level_ = Number.parseInt(value, 10) })
                }, [
                  m('option', { value: 0, selected: this.level_ === 0 }, 'Все сообщения'),
                  m('option', { value: 1, selected: this.level_ === 1 }, 'Важные сообщения и ошибки'),
                  m('option', { value: 2, selected: this.level_ === 2 }, 'Ошибки и предупреждения')
                ]),
              ]),
              m('.col-2.col-lg-auto', { style: 'display: flex;align-items: center;' }, [
                // this.listening_
                //   ? m('button.btn.btn-outline-danger.w-100.h-100', { onclick: () => { listener.unsubscribe('log', this.cb_); this.listening_ = false } }, m('i.fa.fa-power-off'))
                //   : m('button.btn.btn-outline-success.w-100.h-100', { onclick: () => { listener.subscribe('log', this.cb_); this.listening_ = true } }, m('i.fa.fa-power-off')),
                m('.custom-control.custom-switch', [
                  m('input', {
                    type: 'checkbox',
                    class: 'custom-control-input',
                    id: 'auto_update_check',
                    checked: this.listening_,
                    onclick: (event) => {
                      if (event.target.checked) {
                        listener.subscribe('log', this.cb_)
                        this.listening_ = true
                      } else {
                        listener.unsubscribe('log', this.cb_)
                        this.listening_ = false
                      }
                    }
                  }),
                  m('label.custom-control-label', { for: 'auto_update_check' }, 'Автообновление'),
                ])
              ])
            ]),
          ]),
          // Control buttons
          m('a#save_log_to_file', { style: 'display: none' }),
          m('.col-10.col-md-auto', m('button.btn.btn-outline-dark.w-100.h-100', { onclick: () => { this.onSaveLog() } }, m('i.fa.fa-download'))),
          m('.col-10.col-md-auto', m('button.btn.btn-outline-dark.w-100.h-100', { onclick: () => { this.onSaveErrorLog() } }, 'Cкачать журнал ошибок сервера')),
          m('.col-2.col-md-auto', m('button.btn.btn-outline-danger.w-100.h-100', { onclick: () => { this.logs_ = [] } }, m('i.fas.fa-trash-alt')))
        ])
      ]),

      m('table.table.table-sm.table-hover.table-striped.mw-100', [
        m('tbody', [
          this.logs_.map((log, idx) => m('tr', { class: log.color }, [
            m('th', this.logs_.length - idx),
            m('td', { style: 'word-break: break-all' }, log.message)
          ]))
        ])
      ]),
      this.listening_ ? m('#confirm_leave', { style: 'display: none' }) : m('')
    ])) // system_log
  }
}
