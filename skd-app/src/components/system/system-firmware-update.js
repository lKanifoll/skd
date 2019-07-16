'use strict'
import m from 'mithril'
import AuthService from '../../services/auth'
import Util from '../../util'
import Status from '../status'
import InfoModel from '../../models/info'
import jquery from 'jquery'

export default class SystemFirmwareUpdate {
  constructor() {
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
        if (err.status === 401) { return m.route.set('/login') }
        this.connError_ = false
        this.status_.error = `Ошибка при закрузке данных: ${err.message}`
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
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(res => {
        if (this.connError_) { this.status_.success = 'Связь восстановлена'; this.connError_ = false }

        this.updateStatus_ = res.status
        this.stage_ = res.stage || ''
        if (res.progress) { this.progress_ = res.progress }
        if (res.status === 'STOPPED' && this.progress_ !== null && !res.error_status ) { this.progress_ = 100 }
        if (res.error_status) {
          this.updateError_ = res.error_status
          this.status_.error = `Ошибка обновления: ${this.updateError_}`
        }

        const element = document.getElementById('update_spinner')
        if (element) {
          this.stage_ ? m.render(element, '  ' + this.stage_) : m.render(element, '  Обновление запущено')
        }
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login') }
        if (!err.status) { this.connError_ = true }
        this.status_.error = `Ошибка получения статуса обновления: ${err.message}`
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
      data: data,
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
    .then(() => {
      this.updateStatus_ = 'STARTED'
      this.progress_ = 0
    })
    .catch(err => {
      if (err.status === 401) { return m.route.set('/login') }
      this.connError_ = false
      this.status_.error = `Не удалось начать обновление: ${err.message}`
    })
  }

  view() {
    return m('.container', [
      m('h3.text-center', 'Обновление прошивки контроллера'),
      m('#firmware_update_satus'),
      m('table.table.table-sm.table-striped.table-hover.mb-0', {
        onclick: () => { jquery('#firmware_versions_collapse').collapse('toggle') },
        style: 'cursor: pointer'
      }, [
        m('thead', m('tr', m('th', 'Текущая версия'), m('th', this.version_.main))),
      ]),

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
            })
          ])
        ])
      ]),

      m('.mt-2', [
        this.progress_ !== null ?
          m('.progress.mb-4', m(`.progress-bar.progress-bar-striped.progress-bar-animated`,
            { style: `width: ${this.progress_}%`, class: this.updateError_ ? 'bg-danger' : this.progress_ === 100 ? 'bg-success': '' },
            `${this.progress_}%`)):
          m(''),
        m('.input-group.mb-2', [
          m('.custom-file', [
            m('input.custom-file-input#firmware_file', {
              type: 'file',
              onchange: m.withAttr('files', files => { if (files.length) { this.loadFromFile(files[0]) } })
            }),
            m('label.custom-file-label#firmware_file_label', {
              for: 'firmware_file',
              'data-browse': 'Выбрать файл обновления'
            }, 'Файл обновления не выбран')
          ])
        ]),
        m('button.btn.btn-outline-dark', {
          disabled: this.updateFile_ === null || this.updateStatus_ !== 'STOPPED',
          onclick: () => { this.sendUpdate() }
        }, [
            this.updateStatus_ !== 'STOPPED' ?
              m('.d-flex.align-items-center', [
                m('.spinner-grow'),
                m('span.ml-2#update_spinner', 'Обновление запущено')
              ]) :
              'Установить обновление'
        ])
      ])
    ])
  }
}
