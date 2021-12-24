import m from 'mithril'
import InfoModel from '../../models/info'
import DeviceModel from '../../models/device'
import Status from '../status'
import AuthService from '../../services/auth'
import Util from '../../utils/util'
import Localized from '../../models/localiztion'

export default class OsdpStats {
  constructor() {
    this.localized_ = new Localized()
    this.serial_ = ''
    this.status_ = new Status()
    this.devices_ = []
    this.loading_ = false
  }

  oncreate() {
    m.mount(document.getElementById('osdp_stats_status'), this.status_)

    this.loading_ = true
    InfoModel.load()
      .then(info => {
        this.serial_ = info.serial
        return DeviceModel.loadByController(this.serial_)
      })
      .then(devices => {
        this.devices_ = devices.filter(dev => dev.address !== '/0')
        return this.loadDeviceStats()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/controller/osdp_stats' }); return }
        this.status_.error = `${this.localized_.statusErrorLoadData}: ${err.message}`
        this.loading_ = false
      })
  }

  loadDeviceStats() {
    this.loading_ = true
    return new Promise(resolve => {
      m.request({
        method: 'GET',
        url: '/api/v1/osdp/stats',
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(stats => {
          stats.forEach(stat => {
            const device = this.devices_.find(dev => dev.address === stat.device_addr)
            if (!device) { return }
            device.link_stat = Math.ceil((stat.rx * 100) / (stat.tx || 1))
            device.link_rx = stat.rx
            device.link_tx = stat.tx
            if (device.link_stat > 100) { device.link_stat = 100 }

            device.link_color = 'bg-danger'
            if (device.link_stat > 60) { device.link_color = 'bg-warning' }
            if (device.link_stat > 95) { device.link_color = 'bg-success' }
          })
          this.devices_.sort((a, b) => {
            if (a.link_stat < b.link_stat) { return -1 }
            if (a.link_stat === b.link_stat) { return 0 }
            return 1
          })
          this.loading_ = false
          m.redraw()
          resolve()
        })
        .catch(err => {
          if (err.status === 401) { m.route.set('/login', { redirect: '/controller/osdp_stats' }); return }
          this.status_.error = `${this.localized_.osdpErrorLoadData}: ${err.message}`
          this.loading_ = false
        })
    })
  }

  clearDeviceStats() {
    m.request({
      method: 'DELETE',
      url: '/api/v1/osdp/stats',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => {
        this.devices_.forEach(dev => { dev.link_stat = 0 })
        setTimeout(this.loadDeviceStats.bind(this), 2000)
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/controller/osdp_stats' }); return }
        this.status_.error = `${this.localized_.osdpErrorClearStatistics}: ${err.message}`
      })
  }

  view() {
    return m('.row', m('.col-xl-11#osdp_stats', [
      m('.d-flex.flex-column.flex-md-row.pb-2.mb-2', [
        m('span.h1.flex-grow-1', this.localized_.osdpDeviceLinkLabel),
        m('.d-flex.align-items-center', [
          this.loading_
            ? m('button.btn.btn-outline-dark.mr-2', { type: 'button', title: this.localized_.osdpDeviceLinkOptionRefresh, disabled: true }, m('.spinner-grow.spinner-grow-sm'))
            : m('button.btn.btn-outline-dark.mr-2', { type: 'button', title: this.localized_.osdpDeviceLinkOptionRefresh, onclick: this.loadDeviceStats.bind(this) }, m('i.fas.fa-sync-alt')),
          m('button.btn.btn-outline-danger', { type: 'button', title: this.localized_.osdpDeviceLinkOptionClean, onclick: this.clearDeviceStats.bind(this) }, m('i.fas.fa-trash-alt'))
        ]),
      ]),

      m('#osdp_stats_status'),

      m('.overflow-auto-x', m('', { style: 'min-width: 720px;' }, [
        m('table.table.table-striped.text-center', [
          m('thead', [
            m('tr', [
              m('th', this.localized_.osdpTableAdress),
              m('th', this.localized_.osdpTableName),
              m('th', this.localized_.osdpTableSentReceived),
              m('th', this.localized_.osdpTableConnect),
            ])
          ]),
          m('tbody', [
            this.devices_.map(device => m('tr', [
              m('td', device.address),
              m('td', device.name),
              m('td', `${device.link_tx || 0}/${device.link_rx || 0}`),
              m('td', [
                m('.progress', [
                  m('.progress-bar', { class: device.link_color || '', style: `width: ${device.link_stat || 0}%` }, `${device.link_stat}%`)
                ])
              ]),
            ])),
          ])
        ])
      ])),
    ]))
  }
}
