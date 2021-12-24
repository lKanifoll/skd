import m from 'mithril'
import AuthService from '../../services/auth'
import Util from '../../utils/util'
import Status from '../status'
import Localized from '../../models/localiztion'

export default class SkdControllerSearch {
  constructor() {
    this.localized_ = new Localized()
    this.found_ = []
    this.vpnMembers_ = []
    this.timer_ = null
    this.status_ = new Status()
    this.searchStatus_ = 'STOPPED'
    this.manualIp_ = ''
    this.manualSearch_ = false
  }

  oncreate() {
    this.searchStatus_ = 'STOPPED'
    m.mount(document.getElementById('system_controller_search_status'), this.status_)

    this.getVpnMembers()

    this.timer_ = setInterval(() => {
      this.checkStatus()
      if (this.searchStatus_ === 'STARTED') {
        this.getResults()
      }
    }, 3000)
    this.checkStatus()
    this.getResults()
  }

  onremove() {
    clearInterval(this.timer_)
    this.timer_ = null
  }

  getVpnMembers() {
    m.request({
      method: 'GET',
      url: '/api/v1/vpn/members',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(res => {
        this.vpnMembers_ = res.vpn_members
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/cluster' }); return }
        this.status_.error = `${this.localized_.controllerSearchErrorLoadControllerList}: ${err.message}`
        m.redraw()
      })
  }

  getResults() {
    m.request({
      method: 'GET',
      url: '/api/v1/controller_search',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(res => {
        this.found_ = res.sort((a, b) => (a.serial < b.serial ? -1 : 1))
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/cluster' }); return }
        this.status_.error = `${this.localized_.statusErrorLoadData}: ${err.message}`
        m.redraw()
      })
  }

  checkStatus() {
    m.request({
      method: 'GET',
      url: '/api/v1/controller_search/status',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(res => {
        this.searchStatus_ = res.status
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/cluster' }); return }
        this.status_.error = `${this.localized_.statusErrorLoadData}: ${err.message}`
        m.redraw()
      })
  }

  onStartSearch() {
    this.searchStatus_ = 'STARTED'
    this.found_ = []
    m.request({
      method: 'POST',
      url: '/api/v1/controller_search',
      data: { command: 'START' },
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => {
        this.searchStatus_ = 'STARTED'
        this.found_ = []
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/cluster' }); return }
        this.status_.error = `${this.localized_.controllerSearchErrorStart}: ${err.message}`
        this.searchStatus_ = 'STOPPED'
        m.redraw()
      })
  }

  onStopSearch() {
    m.request({
      method: 'POST',
      url: '/api/v1/controller_search',
      data: { command: 'STOP' },
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => {
        this.searchStatus_ = 'STOPPED'
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/controller_search' }); return }
        this.status_.error = `${this.localized_.controllerSearchErrorStop}: ${err.message}`
      })
  }

  onAddToVpn(device) {
    let element = document.getElementById(`${device.address}_add_btn`)
    if (element) { element.setAttribute('disabled', true) }
    m.request({
      method: 'GET',
      url: '/api/v1/share_vpn',
      data: { serial: device.serial },
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor,
    })
      .then(res => {
        window.open(`${window.location.protocol}//${device.address}/#!/share_vpn/${res.connection_string}`)
        this.vpnMembers_.push({ serial: device.serial })
        element = document.getElementById(`${device.address}_add_btn`)
        if (element) { element.removeAttribute('disabled') }
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/cluster' }); return }
        this.status_.error = `${this.localized_.controllerSearchErrorVpnKey}: ${err.message}`
        element = document.getElementById(`${device.address}_add_btn`)
        if (element) { element.removeAttribute('disabled') }
      })
  }

  onManualSearch(address) {
    if (this.found_.find(ctl => ctl.address === address)) { return }

    this.manualSearch_ = true
    m.request({
      method: 'GET',
      url: `${window.location.protocol}//${address}/api/v1/serial`,
      deserialize: req => req
    })
      .then(serial => {
        this.found_.push({ serial, address })
        this.manualSearch_ = false
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/controller_search' }); return }
        this.status_.error = `${this.localized_.controllerSearchErrorLinkController} ${address}: ${err.message}`
        this.manualSearch_ = false
        m.redraw()
      })
  }

  view() {
    return [
      m('.card.shadow', [
        m('.card-header', m('h4', this.localized_.controllerSearchHeader)),
        m('.card-body.overflow-auto-x', m('div', { style: 'min-width: 720px' }, [
          m('#system_controller_search_status'),

          // Manual add
          m('nav.navbar.navbar-expand-lg.navbar-light.bg-light.mb-2', [
            m('form.form-inline.my-1', {
              onsubmit: event => { event.preventDefault(); this.onManualSearch(this.manualIp_) }
            }, [
              m('.input-group', [
                m('.input-group-prepend', m('span.input-group-text', this.localized_.controllerSearchAdressLabel)),
                m('input.form-control', {
                  type: 'text',
                  value: this.manualIp_,
                  oninput: event => { this.manualIp_ = event.target.value }
                }),
                m('.input-group-append', m('button.btn.btn-outline-success', {
                  type: 'submit',
                  disabled: this.searchStatus_ !== 'STOPPED' || this.manualSearch_ || !this.manualIp_
                }, m('i.fa.fa-plus')))
              ]) // input-group
            ]), // form
          ]),

          // Search results table
          m('table.table.table-hover.table-borderless.table-sm', [
            m('thead', m('tr', [
              m('th', '#'),
              m('th', this.localized_.controllerSearchThAddress),
              m('th', this.localized_.controllerSearchThSerial),
              m('th', this.localized_.controllerSearchThName),
              m('th', this.localized_.controllerSearchThModel),
              m('th', '')
            ])),
            m('tbody', [
              this.found_.map((dev, idx) => {
                const known = this.vpnMembers_.find(member => member.serial === dev.serial) !== undefined
                return m('tr.align-middle', [
                  m('th.align-middle', idx + 1),
                  m('td.align-middle', m('a', {
                    href: `${window.location.protocol}//${dev.address}/#!/`,
                    onclick: event => {
                      event.preventDefault()
                      window.open(`${window.location.protocol}//${dev.address}/#!/`)
                    }
                  }, dev.address)),
                  m('td.align-middle', dev.serial),
                  m('td.align-middle', dev.name),
                  m('td.align-middle', dev.model),
                  m('td.align-middle', [
                    known
                      ? m('button.btn.btn-outline-success', { disabled: true }, this.localized_.controllerSearchAddedSuccess)
                      : m('button.btn.btn-outline-warning', {
                        id: `${dev.address}_add_btn`,
                        onclick: () => this.onAddToVpn(dev)
                      }, this.localized_.controllerSearchAdd)
                  ])
                ])
              })
            ]) // tbody
          ]), // table

          // Search control buttons
          m('button.btn.btn-outline-dark.mr-2', {
            type: 'button',
            disabled: this.searchStatus_ !== 'STOPPED',
            onclick: () => { this.onStartSearch() }
          },
          this.searchStatus_ === 'STOPPED' ? m('i.fa.fa-search.mr-2') : m('.spinner-grow.spinner-grow-sm.mr-2'),
          this.localized_.controllerSearchStartSearch),
          m('button.btn.btn-outline-danger', {
            type: 'button',
            disabled: this.searchStatus_ === 'STOPPED',
            onclick: () => { this.onStopSearch() }
          }, m('i.fa.fa-times.mr-2'), this.localized_.controllerSearchStopSearch)
        ])) // card-body
      ]) // card
    ]
  }
}
