'use strict'
import m from 'mithril'
import AuthService from '../../services/auth'
import Util from '../../util'
import Status from '../status'

export default class SystemFirmwareUpdate {
  constructor() {
    this.status_ = new Status()
    this.updateStatus_ = 'STARTED'
    this.updateData_ = null
    this.timer_ = null
    this.progress_ = null
  }

  oncreate() {
    m.mount(document.getElementById('firmware_update_satus'), this.status_)

    this.checkStatus()
    this.timer_ = setInterval(() => { this.checkStatus() }, 2000)
  }

  onremove() {
    clearInterval(this.timer_)
  }

  checkStatus() {
    this.status_.clear()
    m.request({
      method: 'GET',
      url: '/api/v1/firmware_update',
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(res => {
        this.updateStatus_ = res.status
        if (res.progress) { this.progress_ = res.progress } else { this.progress_ = null }
        if (res.status !== 'STARTED') { this.progress_ = null }
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login') }
        this.status_.error = `Ошибка получения статуса обновления: ${err.message}`
      })
  }

  loadFromFile(file) {
    this.status_.clear()
    const reader = new FileReader()
    reader.readAsDataURL(file)
    reader.onload = event => {
      this.updateData_ = event.target.result.split(',', 2)[1]
      m.redraw()
      m.render(document.getElementById('firmware_file_label'), file.name)
    }
    reader.onerror = event => this.status_.error = `Не удалось открыть файл: ${event.type}`
  }

  sendUpdate() {
    m.request({
      method: 'POST',
      url: '/api/v1/firmware_update',
      data: { update_file: this.updateData_ },
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
    .then(() => {
      this.updateStatus_ = 'STARTED'
      this.status_.success = 'Обновление началось'
      this.progress_ = 0
    })
    .catch(err => {
      if (err.status === 401) { return m.route.set('/login') }
      this.status_.error = `Не удалось начать обновление: ${err.message}`
    })
  }

  view() {
    return m('.container', [
      m('#firmware_update_satus'),
      m('div', [
        this.progress_ ?
          m('.progress.mb-4', m(`.progress-bar.progress-bar-striped.progress-bar-animated`,
            { style: `width: ${this.progress_}%` },
            `${this.progress_}%`)):
          m(''),
        m('.input-group.mb-2', [
          m('.input-group-prepend', m('.input-group-text', 'Файл обновления')),
          m('.custom-file', [
            m('input.custom-file-input#firmware_file', {
              type: 'file',
              onchange: m.withAttr('files', files => { if (files.length) { this.loadFromFile(files[0]) } })
            }),
            m('label.custom-file-label#firmware_file_label', { for: 'firmware_file' }, 'Выберите файл')
          ])
        ]),
        m('button.btn.btn-outline-dark', {
          disabled: this.updateData_ === null || this.updateStatus_ !== 'STOPPED',
          onclick: () => { this.sendUpdate() }
        }, [
            this.updateStatus_ !== 'STOPPED' ?
              m('.d-flex.align-items-center', [
                m('.spinner-grow'),
                ' Обновление запущено'
              ]) :
              'Установить обновление'
        ])
      ])
    ])
  }
}
