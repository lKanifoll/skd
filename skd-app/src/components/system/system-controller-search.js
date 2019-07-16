'use strict'
import m from 'mithril'
import AuthService from '../../services/auth'
import Util from '../../util'
import Status from '../status'

export default class SystemControllerSearch {
  constructor() {
    this.found_ = []
    this.timer_ = null
    this.status_ = new Status()
    this.searchStatus_ = 'STARTED'
  }

  oncreate() {
    this.searchStatus_ = 'STARTED'
    m.mount(document.getElementById('system_controller_search_status'), this.status_)

    this.timer_ = setInterval(() => {
      this.checkStatus()
      if (this.searchStatus_ === 'STARTED') {
        this.getResults()
      }
    }, 2000)
    this.checkStatus()
    this.getResults()
  }

  onremove() {
    clearInterval(this.timer_)
    this.timer_ = null
  }

  getResults() {
    m.request({
      method: 'GET',
      url: '/api/v1/controller_search',
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
    .then(res => {
      this.found_ = res
      m.redraw()
    })
    .catch(err => {
      if (err.status === 401) { return m.route.set('/login') }
      this.status_.error = `Ошибка при загрузке данных: ${err.message}`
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
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login') }
        this.status_.error = `Ошибка при загрузке данных: ${err.message}`
      })
  }

  onStartSearch() {
    this.searchStatus_ = 'STARTED'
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
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login') }
        this.status_.error = `Ошибка при старте поиска: ${err.message}`
        this.searchStatus_ = 'STOPPED'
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
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login') }
        this.status_.error = `Ошибка при остановки поиска: ${err.message}`
      })
  }

  view() {
    return m('.container', [
      m('#system_controller_search_status'),
      m('table.table.table-hover.table-borderless.table-sm', [
        m('thead', m('tr', [
          m('th', { scope: 'col' }, '#'),
          m('th', { scope: 'col' }, 'Адрес'),
          m('th', { scope: 'col' }, 'Серийный номер'),
          m('th', { scope: 'col' }, 'UDN'),
          m('th', { scope: 'col' }, 'Имя')
        ])),
        m('tbody', [
          this.found_.map((dev, idx) => {
            return m('tr', [
              m('th', { scope: 'row' }, idx + 1),
              m('td', dev.address),
              m('td', dev.name),
              m('td', dev.serial),
              m('td', dev.udn)
            ])
          })
        ])
      ]),

      m('button.btn.btn-outline-dark.mr-2', {
        disabled: this.searchStatus_ !== 'STOPPED',
        onclick: () => { this.onStartSearch() }
      },
        this.searchStatus_ === 'STOPPED' ? m('i.fa.fa-search.mr-2') : m('.spinner-grow.spinner-grow-sm.mr-2'),
        'Начать поиск'),
      m('button.btn.btn-outline-danger', {
        disabled: this.searchStatus_ === 'STOPPED',
        onclick: () => { this.onStopSearch() }
      }, m('i.fa.fa-times.mr-2'), 'Остановить поиск')
    ])
  }
}
