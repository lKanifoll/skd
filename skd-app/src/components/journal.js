'use strict'
import m from 'mithril'
import AuditEventModel from '../models/audit-event'

const headers = ['', '#', 'Время', 'Событие', 'Объект действия', 'Кто совершил' ]
const row = ['time_string', 'type', 'href', 'author_name']

export default class Journal {
  constructor() {
    this.audit_ = true
    this.access_ = true

    this.flags_ = [
      { id: 'show_audit_events', name: 'Аудит', key: 'audit_', onclick: () => { this.audit_ = !this.audit_ } },
      { id: 'show_access_events', name: 'Доступ', key: 'access_', onclick: () => { this.access_ = !this.access_ } }
    ]

    this.events_ = AuditEventModel.getCached()
  }

  searchForEvents() {
    this.events_ = []
    if (this.audit_) {
      AuditEventModel.find(0, new Date())
        .then(events => {
          this.events_ = events
        })
    }
  }

  deleteEvents() {
    const promises = []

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
      m('thead', m('tr', headers.map(header => m('th', { scope: 'col' }, header)))),
      m('tbody', this.events_.map((event, idx) => {
        return m('tr', { key: event.uuid, class: event.row_class }, [
          m('td', m('div', { class: 'form-check' }, m('input', {
            type: 'checkbox',
            class: 'form-check-input',
            checked: event.checked,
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
      m('div', { class: 'form-inline' }, [
        this.flags_.map(flag => {
          return m('div', { class: 'custom-control custom-switch my-1 mr-sm-2' }, [
            m('input', {
              type: 'checkbox',
              class: 'custom-control-input',
              id: flag.id,
              checked: this[flag.key],
              onclick: flag.onclick
            }),
            m('label', { class: 'custom-control-label', for: flag.id }, flag.name),
          ])
        }),
        m('button', { type: 'button', class: 'btn btn-outline-primary my-1 mr-sm-2', onclick: () => { this.searchForEvents() } }, 'Найти'),
        m('button', { type: 'button', class: 'btn btn-outline-danger', onclick: () => { this.deleteEvents() } }, 'Удалить')
      ]),
      m('br'),
      this.createEventsTable()
    ])
  }
}
