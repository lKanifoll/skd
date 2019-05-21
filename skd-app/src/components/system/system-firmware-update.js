'use strict'
import m from 'mithril'
import AuthService from '../../services/auth'
import Util from '../../util'
import Status from '../status'

export default class SystemFirmwareUpdate {
  constructor() {
    this.status_ = new Status()
    this.updateStatus_ = 'STARTED'
    this.updateFile_ = null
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
    this.updateFile_ = file
    m.render(document.getElementById('firmware_file_label'), file.name)

    // this.status_.clear()
    // const reader = new FileReader()
    // reader.readAsDataURL(file)
    // reader.onload = event => {
    //   this.updateFile_ = event.target.result.split(',', 2)[1]
    //   m.redraw()
    //
    // }
    // reader.onerror = event => this.status_.error = `Не удалось открыть файл: ${event.type}`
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
          disabled: this.updateFile_ === null || this.updateStatus_ !== 'STOPPED',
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
