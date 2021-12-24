import m from 'mithril'
import jquery from 'jquery'
import AuthService from '../../services/auth'
import Util from '../../utils/util'
import Status from '../status'
import InfoModel from '../../models/info'
import Localized from '../../models/localiztion'

export default class ControllerFirmwareUpdate {
  constructor() {
    this.localized_ = new Localized()
    this.status_ = new Status()
    this.updateStatus_ = 'STARTED'
    this.updateFile_ = null
    this.timer_ = null
    this.progress_ = null
    this.stage_ = ''
    this.version_ = {}
    this.connError_ = false
    this.updateError_ = ''
  }

  oncreate() {
    m.mount(document.getElementById('firmware_update_satus'), this.status_)

    InfoModel.load()
      .then(info => {
        this.version_ = info.version
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.connError_ = false
        this.status_.error = `${this.localized_.errorDataLoad}: ${err.message}`
      })

    this.checkStatus()
    this.timer_ = setInterval(() => { this.checkStatus() }, 2000)
  }

  onremove() {
    clearInterval(this.timer_)
  }

  checkStatus() {
    m.request({
      method: 'GET',
      url: '/api/v1/firmware_update',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(res => {
        if (this.connError_) { this.status_.success = this.localized_.firmwareStatusSuccess; this.connError_ = false }

        this.updateStatus_ = res.status
        this.stage_ = res.stage || ''
        if (res.progress) { this.progress_ = res.progress }
        if (res.error_status) {
          this.updateError_ = res.error_status
          this.status_.error = `${this.localized_.firmwareErrorUpdate}: ${this.updateError_}`
        } else { this.updateError_ = '' }

        const element = document.getElementById('firmware_update_spinner')
        if (element) {
          if (this.stage_) { m.render(element, `  ${this.stage_}`) } else { m.render(element, this.localized_.firmwareStageUpdate) }
        }
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        if (!err.status) { this.connError_ = true }
        this.status_.error = `${this.localized_.firmwareErrorUpdateStatus}: ${err.message}`
      })
  }

  loadFromFile(file) {
    this.updateFile_ = file
    m.render(document.getElementById('firmware_file_label'), file.name)
  }

  sendUpdate() {
    const data = new FormData()
    data.append('update_file_size', this.updateFile_.size.toString())
    data.append('update_file', this.updateFile_, 'update_file')
    m.request({
      method: 'POST',
      url: '/api/v1/firmware_update',
      data,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => {
        this.updateStatus_ = 'STARTED'
        this.progress_ = 0
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.connError_ = false
        this.status_.error = `${this.localized_.firmwareErrorStartUpdate}: ${err.message}`
      })
  }

  view() {
    let progressClass = 'bg-danger'
    if (!this.updateError_) { progressClass = this.progress_ === 100 ? 'bg-success' : 'progress-bar-animated' }

    return m('.row', m('.col-lg-11.mb-4', [
      m('.d-flex.flex-column.flex-md-row.pb-2.mb-2', [
        m('span.h1.flex-grow-1', this.localized_.firmwareUpdateTitle),
      ]),

      // m('h3.text-center', 'Обновление прошивки контроллера'),
      m('#firmware_update_satus'),

      m('table.table.table-sm.table-striped.table-hover.mb-3', {
        onclick: () => { jquery('#firmware_versions_collapse').collapse('toggle') },
        style: 'cursor: pointer'
      }, m('thead', m('tr', m('th', this.localized_.firmwareCurentVersion), m('th', this.version_.main)))),

      // Collapsable versions
      m('.collapse#firmware_versions_collapse', [
        m('table.table.table-sm.table-striped.table-hover', [
          m('tbody', [
            Object.keys(this.version_).map(key => {
              if (key !== 'main') {
                return m('tr', [
                  m('td', { scope: 'row' }, key),
                  m('td', this.version_[key])
                ])
              }
              return null
            })
          ])
        ])
      ]),

      m('', [
        this.progress_ !== null
          ? m('.progress.mb-3', m('.progress-bar.progress-bar-striped', {
            style: `width: ${this.progress_}%`,
            class: progressClass
          }, `${this.progress_}%`))
          : null,

        m('.input-group.mb-3', [
          m('.custom-file', [
            m('input.custom-file-input#firmware_file', {
              type: 'file',
              accept: '.bin',
              onchange: event => { if (event.target.files.length) { this.loadFromFile(event.target.files[0]) } }
            }),
            m('label.custom-file-label#firmware_file_label', {
              for: 'firmware_file',
              'data-browse': this.localized_.firmwareUploadFileLabel
            }, this.localized_.firmwareUploadFileInvalidDeedback)
          ])
        ]),

        m('button.btn.btn-outline-primary', {
          disabled: this.updateFile_ === null || this.updateStatus_ !== 'STOPPED',
          onclick: () => { this.sendUpdate() }
        }, [
          this.updateStatus_ !== 'STOPPED'
            ? m('.d-flex.align-items-center', [
              m('.spinner-grow'),
              m('span.ml-2#firmware_update_spinner', this.localized_.firmwareStatusStart)
            ])
            : this.localized_.firmwareButtonUpdate
        ])
      ])
    ]))
  }
}
