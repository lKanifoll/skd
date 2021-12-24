import m from 'mithril'
import AuthService from '../../services/auth'
import Util from '../../utils/util'
import Status from '../status'
import InfoModel from '../../models/info'
import DeviceModel from '../../models/device'
import Localized from '../../models/localiztion'

export default class ControllerOsdpUpdate {
  constructor() {
    this.localized_ = new Localized()
    this.status_ = new Status()
    this.info_ = null
    this.devices_ = []
    this.selectedDevices_ = {}
    this.updateFile_ = null
    this.updateStatus_ = 'STARTED'
    this.timer_ = null
    this.devicesStats_ = {}
    this.connError_ = false
  }

  oncreate() {
    m.mount(document.getElementById('osdp_update_status'), this.status_)

    InfoModel.load()
      .then(info => {
        this.info_ = info
        return DeviceModel.loadByController(info.serial)
      })
      .then(devices => {
        this.devices_ = devices.filter(device => device.address !== '/0')
        this.checkStatus()
        this.timer_ = setInterval(() => { this.checkStatus() }, 2000)
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.connError_ = false
        this.status_.error = `${this.localized_.osdpErrorLoadDevice}: ${err.message}`
      })
  }

  onremove() {
    clearInterval(this.timer_)
  }

  checkStatus() {
    m.request({
      method: 'GET',
      url: '/api/v1/osdp_update',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(res => {
        if (this.connError_) { this.status_.success = this.localized_.osdpStatusConnectSuccess; this.connError_ = false }

        this.updateStatus_ = res.status
        res.devices.forEach(dev => {
          this.devicesStats_[dev.device_addr] = {
            progress: dev.progress,
            stage: dev.stage,
            error_status: dev.error_status
          }
        })
        if (res.status !== 'STARTED') {
          Object.keys(this.devicesStats_).forEach(address => {
            const stat = this.devicesStats_[address]
            if (!stat.error_status) {
              stat.progress = 100
              stat.stage = this.localized_.osdpStatusUpdateSuccess
            }
          })
        }
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.connError_ = !err.status
        this.status_.error = `${this.localized_.osdpErrorGetStatus}: ${err.message}`
      })
  }

  setUpdateFile(file) {
    this.updateFile_ = file
    m.render(document.getElementById('osdp_update_file_label'), file.name)
  }

  startUpdate() {
    Object.keys(this.selectedDevices_).forEach(address => { this.devicesStats_[address] = { progress: 0, stage: '' } })

    const data = new FormData()
    data.append('devices', JSON.stringify(Object.keys(this.selectedDevices_)))
    data.append('update_file', this.updateFile_, 'update_file')
    m.request({
      method: 'POST',
      url: '/api/v1/osdp_update',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor,
      data
    })
      .then(() => {
        this.updateStatus_ = 'STARTED'
        Object.keys(this.selectedDevices_).forEach(address => {
          this.devicesStats_[address] = { progress: 0, stage: this.localized_.osdpUpdateUploadSuccess }
        })
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.connError_ = false
        this.status_.error = `${this.localized_.osdpErrorStartUpdate}: ${err.message}`
        this.updateStatus_ = 'STOPPED'
      })
  }

  view() {
    return m('.row', m('.col-lg-11', [
      m('.d-flex.flex-column.flex-md-row.pb-2.mb-2', [
        m('span.h1.flex-grow-1', this.localized_.osdpTitle),
      ]),

      m('#osdp_update_status'),

      // Devices selection table
      m('table.table.table-striped', [
        m('thead', [
          m('tr', [
            m('th', { scope: 'col' }, [
              m('.custom-control.custom-checkbox', [
                m('input.custom-control-input#all_check', {
                  type: 'checkbox',
                  checked: this.devices_.length && Object.keys(this.selectedDevices_).length === this.devices_.length,
                  onclick: () => {
                    if (this.updateStatus_ !== 'STOPPED') { return }
                    if (Object.keys(this.selectedDevices_).length < this.devices_.length) {
                      this.devices_.forEach(dev => { this.selectedDevices_[dev.address] = 'table-success' })
                    } else {
                      this.selectedDevices_ = {}
                    }
                  }
                }),
                m('label.custom-control-label', { for: 'all_check' })
              ])
            ]),
            m('th', { scope: 'col' }, this.localized_.osdpTableAdress),
            m('th', { scope: 'col' }, this.localized_.osdpTableNameShort),
            m('th', { scope: 'col' }, this.localized_.osdpTableDescription),
            m('th', { scope: 'col' })
          ])
        ]),
        m('tbody', [
          this.devices_.map(device => {
            const value = this.selectedDevices_[device.address]
            const stat = this.devicesStats_[device.address]
            // Progress background color
            let color = ''
            if (stat && stat.progress === 100) { color = 'bg-success' }
            if (stat && stat.error_status) { color = 'bg-danger' }

            return m('tr', {
              style: 'cursor: pointer',
              onclick: event => {
                if (this.updateStatus_ !== 'STOPPED') { return }

                if (value) {
                  delete this.selectedDevices_[device.address]
                } else {
                  this.selectedDevices_[device.address] = 'table-success'
                }
                event.stopPropagation()
              },
              class: value
            }, [
              m('td', { scope: 'col' }, [
                m('.custom-control.custom-checkbox', [
                  m(`input.custom-control-input#${device.address}_check`, {
                    type: 'checkbox',
                    checked: device.address in this.selectedDevices_,
                    onclick: event => event.stopPropagation()
                  }),
                  m('label.custom-control-label', { for: `${device.address}_check` })
                ])
              ]),
              m('td', device.address),
              m('td', device.name),
              m('td', device.vendor),
              stat
                ? m('td', [
                  stat.error_status
                    ? m('.text-danger', `${stat.progress}% - ${stat.stage}: ${stat.error_status}`)
                    : m('.progress', [
                      m('.progress-bar.progress-bar-striped', {
                        role: 'progressbar',
                        style: `width: ${stat.progress}%`,
                        class: color
                      }, stat.stage),
                    ])
                ])
                : m('td', { scope: 'col' })
            ])
          })
        ])
      ]),

      // Update file input
      m('.input-group.mb-3', [
        m('.custom-file', [
          m('input.custom-file-input#osdp_update_file', {
            type: 'file',
            onchange: m.withAttr('files', files => { if (files.length) { this.setUpdateFile(files[0]) } })
          }),
          m('label.custom-file-label#osdp_update_file_label', {
            for: 'osdp_update_file',
            'data-browse': this.localized_.osdpUploadFileLabel
          }, this.localized_.osdpUploadFileInvalidDeedback)
        ])
      ]),

      // Start button
      m('button.btn.btn-outline-primary', {
        type: 'button',
        disabled: !this.updateFile_ || this.updateStatus_ !== 'STOPPED' || !Object.keys(this.selectedDevices_).length,
        onclick: () => this.startUpdate()
      }, [
        this.updateStatus_ !== 'STOPPED'
          ? m('.d-flex.align-items-center', [
            m('.spinner-grow'),
            m('span.ml-2', this.localized_.osdpStatusStart)
          ])
          : this.localized_.osdpButtonUpdate
      ])
    ]))
  }
}
