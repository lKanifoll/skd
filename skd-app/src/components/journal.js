'use strict'
import m from 'mithril'
import AuditEventModel from '../models/audit-event'
import AccessEventModel from '../models/access-event'

const headers = ['#', 'Время', 'Событие', 'Объект действия', 'Кто совершил']
const row = ['time_string', 'type', 'href', 'author_name']

export default class Journal {
  constructor() {
    this.audit_ = true
    this.access_ = true
    this.autoUpdate_ = false
    this.timerId_ = null
    this.buttonsDisabled_ = false
    this.allChecked_ = false

    this.flags_ = [
      { id: 'show_audit_events', name: 'Аудит', key: 'audit_', onclick: () => { this.audit_ = !this.audit_; sessionStorage.setItem('journal_audit', this.audit_.toString()) } },
      { id: 'show_access_events', name: 'Доступ', key: 'access_', onclick: () => { this.access_ = !this.access_; sessionStorage.setItem('journal_access', this.access_.toString()) } },
      { id: 'show_auto_update', name: 'Авто обновление', key: 'autoUpdate_', onclick: () => { this.toggleAutoUpdate() } }
    ]

    this.events_ = AuditEventModel.getCached()
    this.accessEvents_ = AccessEventModel.getCached()
  }

  oncreate() {
    let flag = sessionStorage.getItem('journal_auto_update')
    if (flag !== undefined) {
      this.autoUpdate_ = !(flag === 'true')
      this.toggleAutoUpdate()
    }
    flag = sessionStorage.getItem('journal_audit')
    if (flag !== null) {
      this.audit_ = (flag === 'true')
    }
    flag = sessionStorage.getItem('journal_access')
    if (flag !== null) {
      this.access_ = (flag === 'true')
    }
  }

  toggleAutoUpdate() {
    this.autoUpdate_ = !this.autoUpdate_
    sessionStorage.setItem('journal_auto_update', this.autoUpdate_.toString())
    if (this.autoUpdate_) {
      this.buttonsDisabled_ = true
      this.timerId_ = setInterval(() => { this.onUpdateTimer() }, 1000)
    } else {
      clearInterval(this.timerId_)
      this.timerId_ = null
      this.buttonsDisabled_ = false
    }
  }

  onUpdateTimer() {
    if (this.audit_) {
      const from = AuditEventModel.getLatestCachedTime()
      const to = new Date()
      AuditEventModel.findMore(from.setSeconds(from.getSeconds() + 1), to)
        .then(events => {
          this.events_ = events
        })
    }

    if (this.access_) {
      const from = AccessEventModel.getLatestCachedTime()
      const to = new Date()
      AccessEventModel.findMore(from.setSeconds(from.getSeconds() + 1), to)
        .then(events => {
          this.accessEvents_ = events
        })
    }
  }

  searchForEvents() {
    this.events_ = []
    if (this.audit_) {
      AuditEventModel.find(0, new Date())
        .then(events => {
          this.events_ = events
        })
        .catch(_err => {

        })
    }

    this.accessEvents_ = []
    if (this.access_) {
      AccessEventModel.find(0, new Date())
        .then(events => {
          this.accessEvents_ = events
        })
        .catch(_err => {

        })
    }
  }

  deleteEvents() {
    const promises = []

    if (this.allChecked_) {
      AuditEventModel.clearCache()
      this.events_.forEach(event => event.delete())
      this.events_ = []
      return
    }

    this.events_ = this.events_.filter(event => {
      if (!event.checked) {
        return true
      } else {
        promises.push(event.delete())
        return false
      }
    })
  }

  createEventsTable() {
    return m('table', { class: 'table table-sm table-hover' }, [
      m('thead', m('tr', [
        m('th', { scope: 'col' }, m('div', { class: 'form-check form-check-inline' }, m('input', {
          type: 'checkbox',
          class: 'form-check-input',
          checked: this.allChecked_,
          onclick: () => { this.allChecked_ = !this.allChecked_ }
        }))),
        headers.map(header => m('th', { key: `header_${header}`, scope: 'col' }, header))
      ])),
      m('tbody', this.accessEvents_.map((event, idx) => {
        return m('tr', { key: event.uuid, class: event.row_class }, [
          m('td', m('div', { class: 'form-check' }, m('input', {
            type: 'checkbox',
            class: 'form-check-input',
            checked: event.checked || this.allChecked_,
            onclick: () => { event.checked = !event.checked }
          }))),
          m('th', { scope: 'row' }, idx + 1),
          row.map(col => m('td', event[col]))
        ])
      }))
    ])
  }

  view() {
    return m('journal', [
      m('.form-inline', [
        this.flags_.map(flag => {
          return m('.custom-control.custom-switch.my-1.mr-2', [
            m('input', {
              type: 'checkbox',
              class: 'custom-control-input',
              id: flag.id,
              checked: this[flag.key],
              onclick: flag.onclick
            }),
            m('label.custom-control-label', { for: flag.id }, flag.name),
          ])
        }),
        m('button#search_btn.btn.btn-outline-primary.mr-2.mb-2', {
          type: 'button',
          disabled: this.buttonsDisabled_,
          onclick: () => { this.searchForEvents() }
        }, 'Найти'),
        m('button#delete_btn.btn.btn-outline-danger.mb-2', {
          type: 'button',
          disabled: this.buttonsDisabled_,
          onclick: () => { this.deleteEvents() }
        }, 'Удалить')
      ]),
      m('br'),
      this.createEventsTable()
    ])
  }
}
