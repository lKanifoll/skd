'use strict'
import m from 'mithril'
import AuthService from '../../services/auth'
import Util from '../../util'
import Status from '../status'

export default class SkdControllerSearch {
  constructor() {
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
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
    .then(res => {
      this.vpnMembers_ = res.vpn_members
      m.redraw()
    })
    .catch(err => {
      if (err.status === 401) { return m.route.set('/login', { redirect: '/skd/cluster' }) }
      this.status_.error = `Ошибка при загрузке списка контроллеров: ${err.message}`
      m.redraw()
    })
  }

  getResults() {
    m.request({
      method: 'GET',
      url: '/api/v1/controller_search',
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
    .then(res => {
      this.found_ = res.sort((a, b) => a.serial < b.serial ? -1 : 1)
      m.redraw()
    })
    .catch(err => {
      if (err.status === 401) { return m.route.set('/login', { redirect: '/skd/cluster' }) }
      this.status_.error = `Ошибка при загрузке данных: ${err.message}`
      m.redraw()
    })
  }

  checkStatus() {
    m.request({
      method: 'GET',
      url: '/api/v1/controller_search/status',
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(res => {
        this.searchStatus_ = res.status
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/skd/cluster' }) }
        this.status_.error = `Ошибка при загрузке данных: ${err.message}`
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
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => {
        this.searchStatus_ = 'STARTED'
        this.found_ = []
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/skd/cluster' }) }
        this.status_.error = `Ошибка при старте поиска: ${err.message}`
        this.searchStatus_ = 'STOPPED'
        m.redraw()
      })
  }

  onStopSearch() {
    m.request({
      method: 'POST',
      url: '/api/v1/controller_search',
      data: { command: 'STOP' },
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => {
        this.searchStatus_ = 'STOPPED'
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/skd/controller_search' }) }
        this.status_.error = `Ошибка при остановки поиска: ${err.message}`
      })
  }

  onAddToVpn(device) {
    let element = document.getElementById(device.address + '_add_btn')
    if (element) { element.setAttribute('disabled', true) }
    m.request({
      method: 'GET',
      url: '/api/v1/share_vpn',
      data: { serial: device.serial },
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor,
    })
      .then(res => {
        window.open(window.location.protocol + '//' + device.address + '/#!/share_vpn/' + res.connection_string)
        this.vpnMembers_.push({ serial: device.serial })
        element = document.getElementById(device.address + '_add_btn')
        if (element) { element.removeAttribute('disabled') }
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/skd/cluster' }) }
        this.status_.error = `Ошибка при получение ключа VPN: ${err.message}`
        element = document.getElementById(device.address + '_add_btn')
        if (element) { element.removeAttribute('disabled') }
      })
  }

  onManualSearch(address) {
    if (this.found_.find(ctl => ctl.address === address)) { return }

    this.manualSearch_ = true
    m.request({
      method: 'GET',
      url: window.location.protocol + '//' + address + '/api/v1/serial',
      deserialize: req => req
    })
      .then(serial => {
        this.found_.push({ serial, address })
        this.manualSearch_ = false
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/skd/controller_search' }) }
        this.status_.error = `Не удалось связаться с контроллером ${address}: ${err.message}`
        this.manualSearch_ = false
        m.redraw()
      })
  }

  view() {
    return m('.container-fluid', [
      m('.card.shadow', { style: 'min-width: 720px' }, [
        m('.card-header', m('h4', 'Добавление контроллеров')),
        m('.card-body', [
          m('#system_controller_search_status'),

          // Manual add
          m('nav.navbar.navbar-expand-lg.navbar-light.bg-light.mb-2', [
            m('form.form-inline.my-1', {
              onsubmit: event => { event.preventDefault(); this.onManualSearch(this.manualIp_) }
            }, [
              m('.input-group', [
                m('.input-group-prepend', m('span.input-group-text', 'Указать адрес вручную:')),
                m('input.form-control', {
                  type: 'text',
                  value: this.manualIp_,
                  oninput: m.withAttr('value', value => {
                    this.manualIp_ = value
                  })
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
              m('th', 'Адрес'),
              m('th', 'Серийный номер'),
              m('th', 'Имя'),
              m('th', 'Модель'),
              m('th', '')
            ])),
            m('tbody', [
              this.found_.map((dev, idx) => {
                const known = this.vpnMembers_.find(member => member.serial == dev.serial) !== undefined
                return m('tr.align-middle', [
                  m('th.align-middle', idx + 1),
                  m('td.align-middle', m('a', {
                    href: window.location.protocol + '//' + dev.address + '/#!/',
                    onclick: event => {
                      event.preventDefault()
                      window.open(window.location.protocol + '//' + dev.address + '/#!/')
                    }
                  }, dev.address)),
                  m('td.align-middle', dev.serial),
                  m('td.align-middle', dev.name),
                  m('td.align-middle', dev.model),
                  m('td.align-middle', [
                    known ? m('button.btn.btn-outline-success', { disabled: true }, 'Добавлен в сеть') :
                    m('button.btn.btn-outline-warning', {
                      id: dev.address + '_add_btn',
                      onclick: () => this.onAddToVpn(dev)
                    } ,'Добавить в сеть')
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
          'Начать поиск'),
          m('button.btn.btn-outline-danger', {
            type: 'button',
            disabled: this.searchStatus_ === 'STOPPED',
            onclick: () => { this.onStopSearch() }
          }, m('i.fa.fa-times.mr-2'), 'Остановить поиск')
        ]) // card-body
      ]) // card
    ]) // container-fluid
  }
}
