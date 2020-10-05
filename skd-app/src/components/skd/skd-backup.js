import m from 'mithril'
// import Command from '../../models/command'
import Status from '../status'
import ProgressBar from '../progress-bar'

export default class SkdBackup {
  constructor() {
    this.status_ = new Status()
    this.waiting_ = false
    this.progress_ = 0
    this.timer_ = null
    this.format_ = 'JSON'
    this.stage_ = ''
    this.events_ = true
    this.staff_ = true
    this.devices_ = true
    this.skd_config_ = true
  }

  oncreate() {
    m.mount(document.getElementById('skd_backup_status'), this.status_)
  }

  onremove() {
    window.clearInterval(this.timer_)
    this.timer_ = null
  }

  /*onTimer() {
    this.progress_ += 2
    if (this.progress_ >= 100) {
      this.progress_ = 0
      window.clearInterval(this.timer_)
      this.timer_ = null
      this.waiting_ = false
    }
    m.redraw()
  }*/

  onImport() {
    this.stage_ = 'Импорт бекапа'
  }

  onExport() {
    this.stage_ = 'Экспорт бекапа'
  }

  /*onReboot() {
    this.waiting_ = true
    Command.sendCommand('REBOOT')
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

  onRestartRest() {
    this.waiting_ = true
    Command.sendCommand('RESTART_REST_API')
        .then(() => {
          this.progress_ = 1
          this.timer_ = window.setInterval(this.onTimer.bind(this), 500)
        })
        .catch(err => {
          if (err.status === 401) { return m.route.set('/login', { redirect: '/controller/reboot' }) }
          this.status_.error = 'Не удалось перезапустить REST сервер: ' + err.message
          this.waiting_ = false
        })
  }*/

  view() {
    return m('skd_backup', [
      m('#skd_backup_status'),

    /*  this.waiting_ ?
        m('.progress.mb-4', [
          m('.progress-bar.bg-success', { role: 'progressbar', style: `width: ${this.progress_}%` })
        ]) : null,*/

      m('div.bg-light.p-3', [
        m('form.form-inline.row', {
          onsubmit: event => { event.preventDefault(); this.onExport() },
        }, [
          m('div.col-3.align-self-baseline', [
            m('select.custom-select', {
              value: this.format_,
              oninput: m.withAttr('value', value => this.format_ = value),
              disabled: this.waiting_
            }, [
              m('option', { value: 'JSON', selected: this.format_ === 'JSON' }, 'В формате JSON'),
              m('option', { value: 'CSV', selected: this.format_ === 'CSV' }, 'В формате CSV')
            ]),

            this.format_ === 'CSV' ? [
              // Choose delimiter
              m('select.custom-select', {
                value: this.delimeter_,
                oninput: m.withAttr('value', value => this.delimeter_ = value)
              }, [
                m('option', { value: ';', selected: this.delimeter_ === ';' }, 'разделитель ";"'),
                m('option', { value: ',', selected: this.delimeter_ === ',' }, 'разделитель ","'),
                m('option', { value: '\t', selected: this.delimeter_ === '\t' }, 'разделитель табуляция')
              ]),

              // Write header?
              m('.custom-control.custom-checkbox.d-inline-flex', [
                m('input.custom-control-input', {
                  type: 'checkbox',
                  checked: this.writeHeader_,
                  disabled: this.waiting_
                }),
                m('label.custom-control-label', {
                  onclick: () => { this.writeHeader_ = !this.writeHeader_ },
                  disabled: this.waiting_
                }, 'Записывать заголовок')
              ])
            ] : null,
          ]),

          m('div.col', [
            m('button.btn.btn-outline-dark.col.mb-4', {
              type: 'button',
              onclick: this.onImport.bind(this),
              disabled: this.waiting_
            }, 'Импортировать'),
            m('button.btn.btn-outline-dark.col', {
              type: 'button',
              onclick: this.onExport.bind(this),
              disabled: this.waiting_
            }, 'Экспортировать'),
            m('.custom-control.custom-checkbox.d-inline-flex', [
              m('input.custom-control-input', {
                type: 'checkbox',
                checked: this.events_,
                disabled: this.waiting_
              }),
              m('label.custom-control-label', {
                onclick: () => { this.events_ = !this.events_ },
                disabled: this.waiting_
              }, 'События')
            ]),
            m('.custom-control.custom-checkbox.d-inline-flex.ml-3', [
              m('input.custom-control-input', {
                type: 'checkbox',
                checked: this.staff_,
                disabled: this.waiting_
              }),
              m('label.custom-control-label', {
                onclick: () => { this.staff_ = !this.staff_ },
                disabled: this.waiting_
              }, 'Персонал')
            ]),
            m('.custom-control.custom-checkbox.d-inline-flex.ml-3', [
              m('input.custom-control-input', {
                type: 'checkbox',
                checked: this.devices_,
                disabled: this.waiting_
              }),
              m('label.custom-control-label', {
                onclick: () => { this.devices_ = !this.devices_ },
                disabled: this.waiting_
              }, 'Оборудование')
            ]),
            m('.custom-control.custom-checkbox.d-inline-flex.ml-3', [
              m('input.custom-control-input', {
                type: 'checkbox',
                checked: this.skd_config_,
                disabled: this.waiting_
              }),
              m('label.custom-control-label', {
                onclick: () => { this.skd_config_ = !this.skd_config_ },
                disabled: this.waiting_
              }, 'Настройки СКД')
            ])

          ])

        ]) // form
      ]),

      this.progress_ && this.progress_ < 100 ?
        m('.mb-4', m(ProgressBar, {
          progress: this.progress_,
          stage: this.stage_
        })) : null
    ])
  }
}
