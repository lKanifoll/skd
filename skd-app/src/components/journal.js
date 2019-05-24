'use strict'
import m from 'mithril'
import AuditEventModel from '../models/audit-event'
import AccessEventModel from '../models/access-event'
import DateTimePicker from './date-time-picker'
import EventCard from './event-card'
import Status from './status'
import AuthService from '../services/auth'
import EventListener from '../services/event-listener'
import jquery from 'jquery'
import { DateTime } from 'luxon'

const headers = ['#', 'Время', 'Событие', 'Объект действия', 'Кто совершил']
const row = ['date_time_string', 'type', 'href', 'author_link']

export default class Journal {
  constructor() {
    this.audit_ = true
    this.access_ = true
    this.autoUpdate_ = false
    this.timerId_ = null
    this.buttonsDisabled_ = false
    this.allChecked_ = false
    this.searchDisabled_ = false
    this.deleteDisabled_ = false

    this.flags_ = [
      { id: 'show_audit_events', name: 'Аудит', key: 'audit_', onclick: () => { this.onAuditToggle() } },
      { id: 'show_access_events', name: 'Доступ', key: 'access_', onclick: () => { this.onAccessToggle() } },
      { id: 'show_auto_update', name: 'Авто обновление', key: 'autoUpdate_', onclick: () => { this.toggleAutoUpdate() } }
    ]

    this.eventListener_ = new EventListener(() => {}, event => { this.onNewEvent(event) })
    this.events_ = []
    this.auditEvents_ = []
    this.accessEvents_ = []
    this.status_ = new Status()
    this.from_ = DateTime.local().startOf('day')
    this.to_ = DateTime.local().endOf('day')

    this.selectedRow_ = null
    this.onClick_ = event => {
      if (this.selectedRow_ !== null && event.target.closest('[events_table]') === null) {
        this.selectedRow_ = null
        m.redraw()
      }
    }
  }

  oninit() {
    let flag = sessionStorage.getItem('journal_auto_update')
    if (flag !== null) {
      this.autoUpdate_ = !(flag === 'true')
      this.toggleAutoUpdate()
    }
    flag = sessionStorage.getItem('journal_audit')
    if (flag !== null) { this.audit_ = (flag === 'true') }
    flag = sessionStorage.getItem('journal_access')
    if (flag !== null) { this.access_ = (flag === 'true') }

    const from = sessionStorage.getItem('journal_from')
    if (from !== null) { this.from_ = DateTime.fromMillis(parseInt(from, 10)) }
    const to = sessionStorage.getItem('journal_to')
    if (to !== null) { this.to_ = DateTime.fromMillis(parseInt(to, 10)) }

    if (this.audit_) { this.auditEvents_ = AuditEventModel.getCached() }
    if (this.access_) { this.accessEvents_ = AccessEventModel.getCached() }
    this.mergeEvents()
  }

  oncreate() {
    document.body.addEventListener('click', this.onClick_)
    const e = document.getElementById('journal_status_container')
    if (e) { m.mount(e, this.status_) }
    if (!AuthService.token) { return m.route.set('/login') }
    jquery('#from_date').on('shown.bs.dropdown', () => m.redraw())
    jquery('#to_date').on('shown.bs.dropdown', () => m.redraw())
  }

  onupdate() {
    if (!AuthService.token) { return m.route.set('/login') }
  }

  onremove() {
    document.body.removeEventListener('click', this.onClick_)
    if (this.timerId_) {
      clearInterval(this.timerId_)
    }
    this.eventListener_.stop()
  }

  onAuditToggle() {
    this.audit_ = !this.audit_
    sessionStorage.setItem('journal_audit', this.audit_.toString())
    if (!this.audit_) {
      this.events_ = this.events_.filter(event => !(event instanceof AuditEventModel))
    } else {
      if (this.access_) { this.mergeEvents() }
      else { this.events_ = this.auditEvents_ }
    }
  }

  onAccessToggle() {
    this.access_ = !this.access_
    sessionStorage.setItem('journal_access', this.access_.toString())
    if (!this.access_) {
      this.events_ = this.events_.filter(event => !(event instanceof AccessEventModel))
    } else {
      if (this.audit_) { this.mergeEvents() }
      else { this.events_ = this.accessEvents_ }
    }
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

  onNewEvent(event, err) {
    if (err) { return this.status_.error = `Ошибка при обработке события: ${err.message}` }

    if (this.events_.size >= 1000) { this.events_.pop() }

    this.events_.unshift(event)
    if (event instanceof AccessEventModel) {
      AccessEventModel.addToCache(event)
    } else {
      AuditEventModel.addToCache(event)
    }

    if (this.selectedRow_ === null) {
      this.selectedRow_ = 0
    } else {
      if (this.selectedRow_ !== 0) { this.selectedRow_ += 1 }
    }

    m.redraw()
  }

  toggleAutoUpdate() {
    this.autoUpdate_ = !this.autoUpdate_
    sessionStorage.setItem('journal_auto_update', this.autoUpdate_.toString())
    if (this.autoUpdate_) {
      this.status_.clear()
      this.eventListener_.start()
        .catch(err => {
          if (err.status === 401) { return m.route.set('/login') }
          this.status_.error = `Ошибка авто обновления событий: ${err.message}`
        })
      this.buttonsDisabled_ = true
      // this.timerId_ = setInterval(() => { this.onUpdateTimer() }, 1000)
    } else {
      this.eventListener_.stop()
      // clearInterval(this.timerId_)
      // this.timerId_ = null
      this.buttonsDisabled_ = false
    }
  }

  onUpdateTimer() {
    this.status_.clear()
    const promises = []
    if (this.audit_) {
      const from = AuditEventModel.getLatestCachedTime()
      const to = new Date()
      from.setMilliseconds(from.getMilliseconds())
      promises.push(AuditEventModel.findMore(from, to))
    }

    if (this.access_) {
      const from = AccessEventModel.getLatestCachedTime()
      const to = new Date()
      from.setMilliseconds(from.getMilliseconds())
      promises.push(AccessEventModel.findMore(from, to))
    }

    Promise.all(promises)
      .then(res => {
        if (this.audit_) {
          this.auditEvents_ = res[0]
          if (this.access_) { this.accessEvents_ = res[1] } else { this.accessEvents_ = [] }
        } else {
          this.auditEvents_ = []
          if (this.access_) { this.accessEvents_ = res[0] }
        }
        this.mergeEvents()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка во время обновления событий: ${err.message}`
      })
  }

  async searchForEvents() {
    this.status_.clear()
    this.events_ = []
    this.auditEvents_ = []
    this.accessEvents_ = []
    this.searchDisabled_ = true
    this.selectedRow_ = null

    const element = document.getElementById('search_btn')
    try {
      m.render(element, m('span.spinner-grow.spinner-grow-sm'))

      if (this.audit_) {
        const events = await AuditEventModel.find(new Date(this.from_.toMillis()), new Date(this.to_.toMillis()))
        this.auditEvents_ = events
      }

      if (this.access_) {
        const events = await AccessEventModel.find(new Date(this.from_.toMillis()), new Date(this.to_.toMillis()))
        this.accessEvents_ = events
      }

      this.mergeEvents()
    } catch (err) {
      if (err.status === 401) { m.route.set('/login'); return }
      this.status_.error = `Ошибка во время загрузки событий: ${err.message}`
    }
    m.render(element, m('i.fa.fa-search'))
    this.searchDisabled_ = false
    m.redraw()
  }

  async deleteEvents() {
    this.status_.clear()
    this.deleteDisabled_ = true
    this.selectedRow_ = null

    const element = document.getElementById('delete_btn')
    try {
      m.render(element, m('span.spinner-grow.spinner-grow-sm'))
      if (this.allChecked_) {
        if (this.audit_) { AuditEventModel.clearCache() }
        if (this.access_) { AccessEventModel.clearCache() }
        const promises = this.events_.map(event => event.delete())
        this.events_ = []
        await Promise.all(promises)
        this.deleteDisabled_ = false
        m.render(element, m('i.fa.fa-trash'))
        m.redraw()
        return
      }

      const promises = []
      this.events_ = this.events_.filter(event => {
        if (!event.checked) {
          return true
        } else {
          promises.push(event.delete())
          return false
        }
      })
      await Promise.all(promises)
    } catch (err) {
      if (err.status === 401) { m.route.set('/login'); return }
      this.status_.error = `Ошибка во время удаления событий: ${err.message}`
    }

    this.deleteDisabled_ = false
    m.render(element, m('i.fa.fa-trash'))
    m.redraw()
  }

  createEventsTable() {
    return m('table.table.table-sm.table-hover', { events_table: true, style: 'cursor: pointer;' }, [
      m('thead', { onclick: () => this.selectedRow_ = null }, m('tr', [
        m('th', { scope: 'col' }, m('.custom-control.custom-checkbox', [
          m('input.custom-control-input', {
            id: 'custom_check_all',
            type: 'checkbox',
            checked: this.allChecked_,
            onclick: () => { this.allChecked_ = !this.allChecked_ }
          }),
          m('label.custom-control-label', { for: 'custom_check_all' })
        ])),
        headers.map(header => m('th', { key: `header_${header}`, scope: 'col' }, header))
      ])),
      m('tbody', this.events_.map((event, idx) => {
        if (this.selectedRow_ === idx) { return m('td', { colspan: 6, class: event.row_class }, m(EventCard, { event })) }
        return m('tr', {
          key: event.uuid,
          class: event.row_class,
          onclick: event => { this.selectedRow_ = idx; event.stopPropagation() }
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
          m('th.text-center', { scope: 'row' }, idx + 1),
          row.map(col => m('td', event[col]))
        ])
      }))
    ])
  }

  view() {
    return m('journal', [
      m('#journal_status_container'),
      m('.navbar.bg-light.mb-4.align-middle', [
        m('.form-inline', [
          this.flags_.map(flag => {
            return m('.custom-control.custom-switch.my-1.mr-4', [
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

          // Date from
          m('.input-group', [
            m('.input-group-prepend', m('span.input-group-text', 'с')),
            m('.dropdown#from_date', [
              m('input.form-control', {
                type: 'text',
                disabled: this.buttonsDisabled_ || this.searchDisabled_,
                value: this.from_.toLocaleString({ hour: 'numeric', minute: 'numeric', day: 'numeric', month: 'long', year: 'numeric' }),
                oninput: event => { event.stopPropagation() },
                'data-toggle': 'dropdown',
                'aria-expanded': false,
                readonly: true
              }),
              m('.dropdown-menu.py-0', {
                onclick: event => event.stopPropagation(),
              }, m(DateTimePicker, {
                date_time: this.from_,
                on_selected_cb: dt => {
                  this.from_ = dt
                  sessionStorage.setItem('journal_from', this.from_.toMillis())
                  jquery('#from_date').dropdown('hide')
                }
              }))
            ])
          ]),

          // Date to
          m('.input-group.mr-2', [
            m('.input-group-prepend', m('span.input-group-text', 'по')),
            m('.dropdown#to_date', [
              m('input.form-control', {
                type: 'text',
                disabled: this.buttonsDisabled_ || this.searchDisabled_,
                value: this.to_.toLocaleString({
                  hour: 'numeric',
                  minute: 'numeric',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric'
                }),
                oninput: event => { event.stopPropagation() },
                'data-toggle': 'dropdown',
                'aria-expanded': false,
                readonly: true
              }),
              m('.dropdown-menu.py-0', {
                onclick: event => event.stopPropagation()
              }, [
                m(DateTimePicker, {
                  date_time: this.to_,
                  on_selected_cb: dt => {
                    this.to_ = dt
                    sessionStorage.setItem('journal_to', this.to_.toMillis())
                    jquery('#to_date').dropdown('hide')
                  }
                })
              ])
            ])
          ]),

          // Control buttons
          m('button#search_btn.btn.btn-outline-primary.mr-2.my-2', {
            type: 'button',
            disabled: this.buttonsDisabled_ || this.searchDisabled_,
            onclick: () => { this.searchForEvents() }
          }, m('i.fa.fa-search')),
          m('button#delete_btn.btn.btn-outline-danger.my-2.mr-4', {
            type: 'button',
            disabled: this.buttonsDisabled_ || this.deleteDisabled_,
            onclick: () => { this.deleteEvents() }
          }, m('i.fa.fa-trash')),

        ]), // form
      ]),
      this.createEventsTable()
    ])
  }
}
