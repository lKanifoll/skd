'use strict'
import m from 'mithril'
import AuthService from '../../services/auth'
import Util from '../../util'
import Status from '../status'
import InfoModel from '../../models/info'
import DeviceModel from '../../models/device'

export default class SystemOsdpUpdate {
  constructor() {
    this.status_ = new Status()
    this.info_ = null
    this.devices_ = []
    this.selectedDevice_ = ''
    this.updateFile_ = null,
    this.updateStatus_ = 'STARTED'
    this.timer_ = null
  }

  oncreate() {
    m.mount(document.getElementById('osdp_update_status'), this.status_)

    InfoModel.load()
      .then(info => {
        this.info_ = info
        return DeviceModel.loadAll()
      })
      .then(devices => {
        this.devices_ = devices.filter(device => device.controller === this.info_.serial)
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login') }
        this.status_.error = `Ошибка при загрузке устройств: ${err.message}`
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
      url: '/api/v1/osdp_update',
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(res => {
        this.updateStatus_ = res.status
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login') }
        this.status_.error = `Ошибка получения статуса обновления: ${err.message}`
      })
  }

  setUpdateFile(file) {
    this.updateFile_ = file
    m.render(document.getElementById('osdp_update_file_label'), file.name)
  }

  startUpdate() {
    const data = new FormData()
    data.append('device_addr', this.selectedDevice_)
    data.append('update_file', this.updateFile_, 'update_file')
    m.request({
      method: 'POST',
      url: '/api/v1/osdp_update',
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor,
      data
    })
      .then(() => {
        this.updateStatus_ = 'STARTED'
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login') }
        this.status_.error = `Не удалось начать обновление: ${err.message}`
        this.updateStatus_ = 'STOPPED'
      })
  }

  view() {
    if (!this.selectedDevice_ && this.devices_.length) {
      this.selectedDevice_ = this.devices_[0].address
    }

    return m('.container', [
      m('h3.text-center', 'Обновление OSDP устройства'),
      m('#osdp_update_status'),
      m('.form-inline', [
        m('select.custom-select.mr-2', {
          value: this.selectedDevice_,
          disabled: this.updateStatus_ !== 'STOPPED',
          oninput: m.withAttr('value', value => {
            this.selectedDevice_ = value
          })
        }, [
          this.devices_.map(device => {
            return m('option', { value: device.address, selected: device.address === this.selectedDevice_ }, device.name)
          })
        ]),
        m('.input-group.flex-grow-1', [
          m('.custom-file', [
            m('input.custom-file-input#osdp_update_file', {
              type: 'file',
              onchange: m.withAttr('files', files => { if (files.length) { this.setUpdateFile(files[0]) } })
            }),
            m('label.custom-file-label#osdp_update_file_label', {
              for: 'osdp_update_file',
              style: 'justify-content: left',
              'data-browse': 'Выбрать файл обновления'
            }, 'Файл обновления не выбран')
          ])
        ])
      ]), // form-inline
      m('button.btn.btn-outline-dark.mt-2', {
        type: 'button',
        disabled: !this.updateFile_ || this.updateStatus_ !== 'STOPPED' || !this.selectedDevice_,
        onclick: () => this.startUpdate()
      }, [
        this.updateStatus_ !== 'STOPPED' ?
          m('.d-flex.align-items-center', [
            m('.spinner-grow'),
            m('span.ml-2#update_spinner', 'Обновление запущено')
          ]) :
          'Установить обновление'
      ])
    ])
  }
}
