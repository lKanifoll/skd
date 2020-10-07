import m from 'mithril'
import Command from '../../models/command'
import Status from '../status'

export default class ControllerReboot {
  constructor() {
    this.status_ = new Status()
    this.waiting_ = false
    this.progress_ = 0
    this.timer_ = null
  }

  oncreate() {
    m.mount(document.getElementById('controller_reboot_status'), this.status_)
  }

  onremove() {
    window.clearInterval(this.timer_)
    this.timer_ = null
  }

  onTimer() {
    this.progress_ += 2
    if (this.progress_ >= 100) {
      this.progress_ = 0
      window.clearInterval(this.timer_)
      this.timer_ = null
      this.waiting_ = false
    }
    m.redraw()
  }

  onClearConfig() {
    this.waiting_ = true
    Command.sendCommand(Command.CLEAR_CONFIG)
      .then(() => {
        this.progress_ = 1
        this.timer_ = window.setInterval(this.onTimer.bind(this), 500)
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/controller/reboot' }) }
        this.status_.error = 'Не удалось стереть конфигурацию: ' + err.message
        this.waiting_ = false
      })
  }

  onRestartRest() {
    this.waiting_ = true
    Command.sendCommand(Command.RESTART_REST_API)
      .then(() => {
        this.progress_ = 1
        this.timer_ = window.setInterval(this.onTimer.bind(this), 500)
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/controller/reboot' }) }
        this.status_.error = 'Не удалось перезапустить REST сервер: ' + err.message
        this.waiting_ = false
      })
  }

  onReboot() {
    this.waiting_ = true
    Command.sendCommand(Command.REBOOT)
      .then(() => {
        this.progress_ = 1
        this.timer_ = window.setInterval(this.onTimer.bind(this), 2000)
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/controller/reboot' }) }
        this.status_.error = 'Не удалось перезагрузить контроллер: ' + err.message
        this.waiting_ = false
      })
  }

  view() {
    return m('controller_reboot', [
      m('#controller_reboot_status'),

      this.waiting_ ?
        m('.progress.mb-4', [
          m('.progress-bar.bg-success', { role: 'progressbar', style: `width: ${this.progress_}%` })
        ]) : null,

      m('button.btn.btn-outline-dark.btn-block', {
        type: 'button',
        onclick: this.onReboot.bind(this),
        disabled: this.waiting_
      }, 'Перезагрузить контроллер'),

      m('button.btn.btn-outline-dark.btn-block', {
        type: 'button',
        onclick: this.onRestartRest.bind(this),
        disabled: this.waiting_
      }, 'Перезапустить REST сервер'),

      m('button.btn.btn-outline-dark.btn-block', {
        type: 'button',
        onclick: this.onClearConfig.bind(this),
        disabled: this.waiting_
      }, 'Стереть конфигурацию'),
    ])
  }
}
