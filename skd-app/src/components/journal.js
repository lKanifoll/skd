'use strict'
import m from 'mithril'
import AuditEventModel from '../models/audit-event'
import AccessEventModel from '../models/access-event'
import DateTimePicker from './date-time/date-time-picker'
import EventCard from './event-card'
import Status from './status'
import AuthService from '../services/auth'
import listener from '../services/sse-listener'
import jquery from 'jquery'
import { DateTime } from 'luxon'

const headers = ['#', 'Время', 'Событие', 'Объект действия', 'Кто совершил']
const row = ['date_time_string', 'type', 'href', 'author_link']

const MAX_AUTO_UPDATE_EVENTS = 300

export default class Journal {
  constructor() {
    this.access_ = true
    this.autoUpdate_ = false
    this.buttonsDisabled_ = false
    this.allChecked_ = false
    this.searchDisabled_ = false
    this.deleteDisabled_ = false

    this.onAuditEvent_ = message => this.onAuditEvent(message)
    this.onAccessEvent_ = message => this.onAccessEvent(message)
    this.onListenerError_ = err => this.status_.error = `Ошибка при получении событий: ${err.message}`
    this.onListenerConnect_ = () => this.status_.success = `Соединение установлено`

    this.events_ = []
    this.accessEvents_ = []
    this.auditEvents_ = []
    this.status_ = new Status()
    this.from_ = DateTime.local().startOf('day')
    this.to_ = DateTime.local().endOf('day')
    this.searchCursor_ = ''
    this.searchCount_ = 0

    this.selectedRow_ = null
    this.onClick_ = event => {
      if (this.selectedRow_ !== null && event.target.closest('[events_table]') === null) {
        this.selectedRow_ = null
        m.redraw()
      }
    }

    this.onScrollCb_ = event => {
      this.onScroll(event)
    }
  }

  oninit() {
    let flag = sessionStorage.getItem('journal_auto_update')
    if (flag !== null) {
      this.autoUpdate_ = !(flag === 'true')
      this.toggleAutoUpdate()
    }
    flag = sessionStorage.getItem('journal_access')
    if (flag !== null) { this.access_ = (flag === 'true') }

    const from = sessionStorage.getItem('journal_from')
    if (from !== null) { this.from_ = DateTime.fromMillis(parseInt(from, 10)) }
    const to = sessionStorage.getItem('journal_to')
    if (to !== null) { this.to_ = DateTime.fromMillis(parseInt(to, 10)) }

    if (this.access_) {
      if (AccessEventModel.last_count) {
        this.accessEvents_ = AccessEventModel.getCached()
        this.events_ = this.accessEvents_
        this.searchCount_ = AccessEventModel.last_count
        this.searchCursor_ = AccessEventModel.last_cursor
      }
    }
    else {
      if (AuditEventModel.last_count) {
        this.auditEvents_ = AuditEventModel.getCached()
        this.events_ = this.auditEvents_
        this.searchCount_ = AuditEventModel.last_count
        this.searchCursor_ = AuditEventModel.last_cursor
      }
    }
  }

  oncreate() {
    if (!AuthService.token) { return m.route.set('/login', { redirect: '/journal' }) }

    window.addEventListener('scroll', this.onScrollCb_)
    document.body.addEventListener('click', this.onClick_)

    document.getElementById('search_btn').focus()

    const element = document.getElementById('journal_status_container')
    if (element) { m.mount(element, this.status_) }

    jquery('#from_date').on('shown.bs.dropdown', () => m.redraw())
    jquery('#to_date').on('shown.bs.dropdown', () => m.redraw())
  }

  onupdate() {
    if (!AuthService.token) { return m.route.set('/login', { redirect: '/journal' }) }
  }

  onremove() {
    document.body.removeEventListener('click', this.onClick_)
    window.removeEventListener('scroll', this.onScrollCb_)
    listener.unsubscribe('access', this.onAccessEvent_)
    listener.unsubscribe('audit', this.onAuditEvent_)
    listener.unsubscribe('error', this.onListenerError_)
    listener.unsubscribe('connect', this.onListenerConnect_)
  }

  onAccessEvent(message) {
    let event
    try {
      event = new AccessEventModel(JSON.parse(message))
    } catch (err) {
      return this.status_.error = `Ошибка при обработке события: ${err.message}`
    }

    if (this.events_.length > MAX_AUTO_UPDATE_EVENTS) { this.events_.pop() }

    // Glue events if needed
    if (!this.events_.find((item, idx) => item.uuid === event.uuid ? this.events_[idx] = event : false )) {
      this.events_.unshift(event)
      if (this.selectedRow_ === null) { this.selectedRow_ = 0 }
      else { if (this.selectedRow_ !== 0) { this.selectedRow_ += 1 } }
    }
    this.searchCount_ = this.events_.length

    m.redraw()
  }

  onAuditEvent(message) {
    let event
    try {
      event = new AuditEventModel(JSON.parse(message))
    } catch (err) {
      return this.status_.error = `Ошибка при обработке события: ${err.message}`
    }

    if (this.events_.length > MAX_AUTO_UPDATE_EVENTS) { this.events_.pop() }
    this.events_.unshift(event)
    this.searchCount_ = this.events_.length

    if (this.selectedRow_ === null) { this.selectedRow_ = 0 }
    else { if (this.selectedRow_ !== 0) { this.selectedRow_ += 1 } }

    m.redraw()
  }

  mergeEvents() {
    this.events_ = []
    let i = 0, j = 0
    for (; i < this.auditEvents_.length && j < this.accessEvents_.length;) {
      const audit = this.auditEvents_[i]
      const access = this.accessEvents_[j]
      if (audit.timestamp > access.timestamp) {
        this.events_.push(audit)
        ++i
      } else {
        this.events_.push(access)
        ++j
      }
    }

    for (; i < this.auditEvents_.length; ++i) {
      this.events_.push(this.auditEvents_[i])
    }

    for (; j < this.accessEvents_.length; ++j) {
      this.events_.push(this.accessEvents_[j])
    }
  }

  toggleAutoUpdate() {
    this.autoUpdate_ = !this.autoUpdate_
    sessionStorage.setItem('journal_auto_update', this.autoUpdate_.toString())
    if (this.autoUpdate_) {
      this.status_.clear()
      this.buttonsDisabled_ = true
      const ts = new Date(DateTime.local().startOf('day').toMillis())
      this.searchCursor_ = ''
      AccessEventModel.find(ts)
        .then(() => {
          this.accessEvents_ = AccessEventModel.getCached()
          return AuditEventModel.find(ts)
        })
        .then(() => {
          this.auditEvents_ = AuditEventModel.getCached()
          this.mergeEvents()
          this.searchCount_ = this.events_.length
          listener.subscribe('access', this.onAccessEvent_)
          listener.subscribe('audit', this.onAuditEvent_)
          listener.subscribe('error', this.onListenerError_)
          listener.subscribe('connect', this.onListenerConnect_)
        })
        .catch(err => {
          if (err.status === 401) { return m.route.set('/login', { redirect: '/journal' }) }
          this.status_.error = `Ошибка во время загрузки событий: ${err.message}`
          this.autoUpdate_ = false
          m.redraw()
        })
    } else {
      listener.unsubscribe('access', this.onAccessEvent_)
      listener.unsubscribe('audit', this.onAuditEvent_)
      listener.unsubscribe('error', this.onListenerError_)
      listener.unsubscribe('connect', this.onListenerConnect_)
      this.buttonsDisabled_ = false
      this.status_.clear()
      AccessEventModel.clearCache()
      this.accessEvents_ = AccessEventModel.getCached()
      AuditEventModel.clearCache()
      this.auditEvents_ = AuditEventModel.getCached()
      if (this.access_) { this.events_ = this.accessEvents_ }
      else { this.events_ = this.auditEvents_ }
    }
  }

  onScroll() {
    if (window.scrollY + window.innerHeight >= document.body.clientHeight) {
      if (!this.searchDisabled_ && this.searchCursor_) { this.searchDisabled_ = true; this.searchForEvents() }
    }
  }

  onEventsTypeChanged() {
    this.searchCursor_ = ''
    this.accessEvents_ = AccessEventModel.getCached()
    this.auditEvents_ = AuditEventModel.getCached()
    if (this.access_) {
      this.events_ = this.accessEvents_
      this.searchCount_ = AccessEventModel.last_count
      this.searchCursor_ = AccessEventModel.last_cursor
    } else {
      this.events_ = this.auditEvents_
      this.searchCount_ = AuditEventModel.last_count
      this.searchCursor_ = AuditEventModel.last_cursor
    }
    sessionStorage.setItem('journal_access', this.access_.toString())
  }

  async onStartSearch() {
    this.clearSearch()

    const now = DateTime.local()
    if (this.from_ > now) { this.from_ = now.startOf('day') }
    if (this.from_ > this.to_) { this.to_ = now.endOf('day') }

    try {
      if (this.access_) {
        this.searchCount_ = await AccessEventModel.count(new Date(this.from_.toMillis()), new Date(this.to_.toMillis()))
      } else {
        this.searchCount_ = await AuditEventModel.count(new Date(this.from_.toMillis()), new Date(this.to_.toMillis()))
      }
      await this.searchForEvents()
    } catch (err) {
      if (err.status === 401) { return m.route.set('/login', { redirect: '/journal' }) }
      this.status_.error = `Ошибка во время поиска событий: ${err.message}`
    }

    m.redraw()
  }

  async searchForEvents() {
    this.searchDisabled_ = true

    const element = document.getElementById('search_btn')
    try {
      m.render(element, m('span.spinner-grow.spinner-grow-sm'))

      if (this.access_) {
        const res = await AccessEventModel.find(new Date(this.from_.toMillis()), new Date(this.to_.toMillis()), this.searchCursor_)
        this.accessEvents_ = AccessEventModel.getCached()
        this.searchCursor_ = res.cursor
        this.events_ = this.accessEvents_
      } else {
        const res = await AuditEventModel.find(new Date(this.from_.toMillis()), new Date(this.to_.toMillis()), this.searchCursor_)
        this.auditEvents_ = AuditEventModel.getCached()
        this.searchCursor_ = res.cursor
        this.events_ = this.auditEvents_
      }
    } catch (err) {
      if (err.status === 401) { return m.route.set('/login', { redirect: '/journal' }) }
      this.status_.error = `Ошибка во время загрузки событий: ${err.message}`
    }
    m.render(element, m('i.fa.fa-search'))
    this.searchDisabled_ = false
    m.redraw()
  }

  clearSearch() {
    this.searchCursor_ = ''
    this.selectedRow_ = null
    this.status_.clear()
    this.searchCount_ = 0

    if (this.access_) {
      AccessEventModel.clearCache()
      this.accessEvents_ = AccessEventModel.getCached()
      this.events_ = this.accessEvents_
    } else {
      AuditEventModel.clearCache()
      this.auditEvents_ = AuditEventModel.getCached()
      this.events_ = this.auditEvents_
    }
  }

  async deleteEvents() {
    this.status_.clear()
    this.deleteDisabled_ = true
    this.selectedRow_ = null

    const element = document.getElementById('delete_btn')
    try {
      m.render(element, m('span.spinner-grow.spinner-grow-sm'))
      if (this.allChecked_) {
        for (let event of this.events_) {
          await event.delete()
        }
        this.onEventsTypeChanged()
        this.deleteDisabled_ = false
        m.render(element, m('i.fas.fa-trash-alt'))
        m.redraw()
        return
      }

      for (let event of this.events_) {
        if (event.checked) { await event.delete() }
      }
      this.clearSearch()
      this.onStartSearch()
    } catch (err) {
      if (err.status === 401) { return m.route.set('/login', { redirect: '/journal' }) }
      this.status_.error = `Ошибка во время удаления событий: ${err.message}`
    }

    this.deleteDisabled_ = false
    m.render(element, m('i.fas.fa-trash-alt'))
    m.redraw()
  }

  createEventsTable() {
    return m('table.table.table-sm.table-hover', { events_table: true, style: 'cursor: pointer;' }, [
      m('thead', { onclick: () => this.selectedRow_ = null }, m('tr', [
        m('th.bg-white', { style: 'position: sticky; top: 0; z-index: 1500' }, m('.custom-control.custom-checkbox', [
          m('input.custom-control-input', {
            id: 'custom_check_all',
            type: 'checkbox',
            checked: this.allChecked_,
            onclick: () => { this.allChecked_ = !this.allChecked_ }
          }),
          m('label.custom-control-label', { for: 'custom_check_all' })
        ])),
        headers.map(header => m('th.bg-white', { key: `header_${header}`, style: 'position: sticky; top: 0;' }, header))
      ])), // thead
      m('tbody', [
        this.events_.map((event, idx) => {
          if (this.selectedRow_ === idx) {
            return m('tr', {
              class: event.row_class,
              key: event.uuid
            }, m('td', { colspan: 6 }, m(EventCard, { event, on_close_cb: () => { this.selectedRow_ = null } })))
          } else {
            return m('tr', {
              key: event.uuid,
              class: event.row_class,
              onclick: clEvent => { this.selectedRow_ = idx; clEvent.stopPropagation() }
            }, [
              m('td', {
                onclick: clEvent => { event.checked = !event.checked; clEvent.stopPropagation() }
              }, m('.custom-control.custom-checkbox', [
                m('input.custom-control-input', {
                  id: `custom_check_${event.uuid}`,
                  type: 'checkbox',
                  checked: event.checked || this.allChecked_,
                  onclick: () => { event.checked = !event.checked }
                }),
                m('label.custom-control-label', { for: `custom_check_${event.uuid}` })
              ])),
              m('td.text-center', m('strong', this.searchCount_ - idx)),
              row.map(col => m('td', event[col]))
            ])
          }
        }), // map
        this.searchDisabled_ && !this.autoUpdate_ ?
          m('tr.text-center', m('td', { colspan: 6 }, m('.spinner-border.spinner-border-sm'))) : null
      ]) // tbody
    ]) // table
  }

  view() {
    return m('journal', [
      m('#journal_status_container'),

      // Journal controls
      m('.navbar.bg-light.mb-4.align-middle', [
        m('form.form-inline.flex-grow-1', { onsubmit: event => { event.preventDefault(); this.onStartSearch() } }, [

          // Auto update
          m('.custom-control.custom-switch.my-3.mr-4', [
            m('input', {
              type: 'checkbox',
              class: 'custom-control-input',
              id: 'auto_update_check',
              checked: this.autoUpdate_,
              onclick: () => { this.toggleAutoUpdate() }
            }),
            m('label.custom-control-label', { for: 'auto_update_check' }, 'Авто обновление'),
          ]),

          // Access events radio
          m('.custom-control.custom-radio.custom-control-inline.my-2.mr-4', { style: this.autoUpdate_ ? 'display: none' : '' }, [
            m('input.custom-control-input', {
              type: 'radio',
              id: 'access_radio',
              checked: this.access_,
              onchange: event => {
                if (event.target.checked) { this.access_ = true }
                else { this.access_ =false }
                this.onEventsTypeChanged()
              }
            }),
            m('label.custom-control-label', { for: 'access_radio' }, 'Доступ'),
          ]),

          // Audit events radio
          m('.custom-control.custom-radio.custom-control-inline.my-2.mr-4', { style: this.autoUpdate_ ? 'display: none' : '' }, [
            m('input.custom-control-input', {
              type: 'radio',
              id: 'audit_radio',
              checked: !this.access_,
              onchange: event => {
                if (event.target.checked) { this.access_ = false }
                else { this.access_ = true }
                this.onEventsTypeChanged()
              }
            }),
            m('label.custom-control-label', { for: 'audit_radio' }, 'Аудит'),
          ]),

          // Date from
          m('.input-group', { style: this.autoUpdate_ ? 'display: none' : 'width: 300px' }, [
            m('.input-group-prepend', m('span.input-group-text', 'с')),
            m('.dropdown#from_date.flex-grow-1', [
              m('input.form-control', {
                type: 'text',
                disabled: this.buttonsDisabled_ || this.searchDisabled_,
                value: this.from_.toFormat('DDD t'),
                oninput: event => { event.stopPropagation() },
                'data-toggle': 'dropdown',
                'aria-expanded': false,
                readonly: true,
                style: { width: '100%' }
              }),
              m('.dropdown-menu.py-0', {
                type: 'button',
                onclick: event => event.stopPropagation(),
              }, m(DateTimePicker, {
                date_time: this.from_,
                on_selected_cb: dt => {
                  this.from_ = dt
                  sessionStorage.setItem('journal_from', this.from_.toMillis())
                  this.clearSearch()
                }
              }))
            ])
          ]),

          // Date to
          m('.input-group.mr-2', { style: this.autoUpdate_ ? 'display: none' : 'width: 300px' }, [
            m('.input-group-prepend', m('span.input-group-text', 'по')),
            m('.dropdown#to_date.flex-grow-1', [
              m('input.form-control', {
                type: 'text',
                disabled: this.buttonsDisabled_ || this.searchDisabled_,
                value: this.to_.toFormat('DDD t'),
                oninput: event => { event.stopPropagation() },
                'data-toggle': 'dropdown',
                'aria-expanded': false,
                readonly: true,
                style: { width: '100%' }
              }),
              m('.dropdown-menu.py-0', {
                type: 'button',
                onclick: event => event.stopPropagation()
              }, [
                m(DateTimePicker, {
                  date_time: this.to_,
                  on_selected_cb: dt => {
                    this.to_ = dt
                    sessionStorage.setItem('journal_to', this.to_.toMillis())
                    this.clearSearch()
                  }
                })
              ])
            ])
          ]),

          // Control buttons
          m('div', { style: this.autoUpdate_ ? 'display: none' : '' }, [
            m('button#search_btn.btn.btn-outline-primary.mr-2.my-2', {
              type: 'submit',
              disabled: this.buttonsDisabled_ || this.searchDisabled_,
            }, m('i.fa.fa-search')),
            m('button#delete_btn.btn.btn-outline-danger.my-2.mr-4', {
              type: 'button',
              disabled: this.buttonsDisabled_ || this.deleteDisabled_,
              onclick: () => { this.deleteEvents() }
            }, m('i.fas.fa-trash-alt'))
          ])

        ]), // form
      ]),
      this.createEventsTable()
    ])
  }
}
