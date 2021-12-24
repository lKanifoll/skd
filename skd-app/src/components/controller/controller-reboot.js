import m from 'mithril'
import Command from '../../models/command'
import ConfirmDialog from '../common/confirm-dialog'
import Status from '../status'
import BasicComponent from '../common/basic-component'

export default class ControllerReboot extends BasicComponent {
  constructor(vnode) {
    super(vnode)
    this.componentName_ = 'controller_reboot'
    this.componentPath_ = '/controller/reboot'

    this.status_ = new Status()
    this.waiting_ = false
    this.progress_ = 0
    this.timer_ = null
    this.confirmDialog_ = null
  }

  oncreate() {
    super.oncreate()
    m.mount(document.getElementById('controller_reboot_status'), this.status_)
  }

  onremove() {
    super.onremove()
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
        this.waiting_ = false
        this.onError(err, this.localized_.rebootErrorCleanConfig)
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
        this.waiting_ = false
        this.onError(err, this.localized_.rebootErrorRestartServer)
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
        if (err.status === 401) { m.route.set('/login', { redirect: '/controller/reboot' }); return }
        this.status_.error = `${this.localized_.rebootErrorRestartController}: ${err.message}`
        this.waiting_ = false
      })
  }

  componentView() {
    return m('.row', m('.col-xl-6', [
      m('.d-flex.flex-column.flex-md-row.pb-2', [
        m('span.h1.flex-grow-1', this.localized_.rebootPageTitle),
      ]),

      m('.dropdown-divider.pb-3'),

      m('', [
        m('.row', m('.col-12', [
          this.waiting_
            ? m('.progress.mb-4', [
              m('.progress-bar.bg-success', { role: 'progressbar', style: `width: ${this.progress_}%` })
            ])
            : null
        ])),

        // m('.dropdown-divider.mt-0.mb-4'),

        m('.row', m('.col-md-7',
          m('button.btn.btn-outline-primary.btn-block', {
            type: 'button',
            onclick: () => {
              this.confirmDialog_ = m(ConfirmDialog, {
                question: this.localized_.rebootConfirmDialog,
                on_confirm_cb: () => { this.onReboot() },
                on_cancel_cb: () => { this.confirmDialog_ = null },
                id: 'reboteController'
              })
            },
            disabled: this.waiting_
          }, this.localized_.rebootButtonRestart),

          m('button.btn.btn-outline-primary.btn-block', {
            type: 'button',
            onclick: () => {
              this.confirmDialog_ = m(ConfirmDialog, {
                question: this.localized_.rebootRestRestartConfirmDialog,
                on_confirm_cb: () => this.onRestartRest(),
                on_cancel_cb: () => { this.confirmDialog_ = null },
                id: 'reboteServer'
              })
            },
            disabled: this.waiting_
          }, this.localized_.rebootRestRestartButton),

          m('button.btn.btn-outline-danger.btn-block', {
            type: 'button',
            onclick: () => {
              this.confirmDialog_ = m(ConfirmDialog, {
                question: this.localized_.rebootCleanConfigConfirmDialog,
                on_confirm_cb: () => this.onClearConfig(),
                on_cancel_cb: () => { this.confirmDialog_ = null },
                id: 'clearConfig'
              })
            },
            disabled: this.waiting_
          }, this.localized_.rebootCleanConfigButton))),

        this.confirmDialog_
      ])
    ]))
  }
}
