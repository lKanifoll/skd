'use strict'
import m from 'mithril'
import AuditEventModel from '../../models/audit-event'
import AccessEventModel from '../../models/access-event'
import NotificationEventModel from '../../models/notification-event'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import StaffModel from '../../models/staff'
import DateTimePicker from '.././date-time/date-time-picker'
import DropdownInput from '../dropdown-input'
import EventCard from '.././event-card'
import Status from '.././status'
import AuthService from '../../services/auth'
import listener from '../../services/sse-listener'
import jquery from 'jquery'
import { DateTime } from 'luxon'

const headers = ['#', 'Время', 'Событие', 'Объект действия', 'Кто совершил']
const row = ['date_time_string', 'type', 'href', 'author_link']

const MAX_AUTO_UPDATE_EVENTS = 300

export default class Journal {
  constructor() {
    this.autoUpdate_ = false
    this.buttonsDisabled_ = false
    this.searchDisabled_ = false

    this.onListenerError_ = err => this.status_.error = `Ошибка при получении событий: ${err.message}`
    this.onListenerConnect_ = () => this.status_.success = `Соединение установлено`

    this.eventsCtx_ = {
      [AccessEventModel.TYPE]: { events: [], Model: AccessEventModel, on_event: message => this.onAccessEvent(message) },
      [AuditEventModel.TYPE]: { events: [], Model: AuditEventModel, on_event: message => this.onAuditorNotificationEvent(message, AuditEventModel) },
      [NotificationEventModel.TYPE]: { events: [], Model: NotificationEventModel, on_event: message => this.onAuditorNotificationEvent(message, NotificationEventModel) },
    }
    this.accessPoint_ = { Model: AccessPointsFactory }

    this.eventsType_ = AccessEventModel.TYPE

    this.events_ = []
    this.resultEventsFilter_ = []
    this.status_ = new Status()
    this.from_ = DateTime.local().startOf('day')
    this.to_ = DateTime.local().endOf('day')
    this.searchCursor_ = ''
    this.searchCount_ = 0

    this.eventTypeList_ = []
    this.AccessPointsList_ = []
    this.staff_ = []
    this.cashEventTypeList_ = []
    this.cashAccessPointsList_ = []

    this.showSubFilter_ = false
    this.filter = ''
    this.eventFilter = ''
    this.accessPointFilter = ''
    this.staffFilter = ''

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
    this.eventsType_ = sessionStorage.getItem('journal_event_type') || AccessEventModel.TYPE


    const from = sessionStorage.getItem('journal_from')
    if (from !== null) { this.from_ = DateTime.fromMillis(parseInt(from, 10)) }
    const to = sessionStorage.getItem('journal_to')
    if (to !== null) { this.to_ = DateTime.fromMillis(parseInt(to, 10)) }

    const ctx = this.eventsCtx_[this.eventsType_]
    if (ctx.Model.last_count) {
      this.events_ = ctx.Model.getCached()
      this.searchCount_ = ctx.Model.last_count
      this.searchCursor_ = ctx.Model.last_cursor

      this.resultEventsFilter_ = this.events_
    }

    this.initFilterList(ctx.Model)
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

    Object.keys(this.eventsCtx_).forEach(key => {
      listener.unsubscribe(key, this.eventsCtx_[key].on_event)
    })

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

  onAuditorNotificationEvent(message, Model) {
    let event
    try {
      event = new Model(JSON.parse(message))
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

    const keys = Object.keys(this.eventsCtx_)
    const its = keys.map(() => 0)

    for (;;) {
      let max = -1, idx = 0
      for (let i = 0; i < its.length; ++i) {
        const ctx = this.eventsCtx_[keys[i]]
        if (ctx.events.length <= its[i]) {
          continue
        }

        if (max < ctx.events[its[i]].timestamp) { max = ctx.events[its[i]].timestamp; idx = i; continue }
      }

      if (max === -1) { break }

      this.events_.push(this.eventsCtx_[keys[idx]].events[its[idx]])
      ++its[idx]
    }
    this.resultEventsFilter_ = this.events_
  }

  async onStafftSearch() {
    const [surname, name] = this.staffFilter.trim().split(' ')
    const search = {
      surname: surname,
      name: name
    }

    try {
      const res = await StaffModel.search(search)
      this.staff_ = res.staff.slice(0).map(staff => {return staff.surname + ' ' + staff.name + ' ' + staff.second_name})
    } catch (err) {
      if (err.status === 401) { return m.route.set('/login', { redirect: '/staff' }) }
      this.status_.error = `Ошибка поиска: ${err.message}`
    }
  }

  async toggleAutoUpdate() {
    this.autoUpdate_ = !this.autoUpdate_
    sessionStorage.setItem('journal_auto_update', this.autoUpdate_.toString())
    if (this.autoUpdate_) {
      this.status_.clear()
      this.buttonsDisabled_ = true
      const ts = new Date(DateTime.local().startOf('day').toMillis())
      this.searchCursor_ = ''

      try {
        const keys = Object.keys(this.eventsCtx_)
        for (let key of keys) {
          const ctx = this.eventsCtx_[key]
          const res = await ctx.Model.find(ts)
          ctx.events = res.events
          this.mergeEvents()
          this.searchCount_ = this.events_.length

          Object.keys(this.eventsCtx_).forEach(key => {
            listener.subscribe(key, this.eventsCtx_[key].on_event)
          })
          listener.subscribe('error', this.onListenerError_)
          listener.subscribe('connect', this.onListenerConnect_)
        }
      } catch (err) {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/journal' }) }
        this.status_.error = `Ошибка во время загрузки событий: ${err.message}`
        this.autoUpdate_ = false
      }
      m.redraw()
    } else {
      listener.unsubscribe('error', this.onListenerError_)
      listener.unsubscribe('connect', this.onListenerConnect_)
      Object.keys(this.eventsCtx_).forEach(key => {
        const ctx = this.eventsCtx_[key]
        listener.unsubscribe(key, ctx.on_event)
        ctx.Model.clearCache()
        ctx.events = ctx.Model.getCached()
      })
      this.buttonsDisabled_ = false
      this.status_.clear()
      this.events_ = this.eventsCtx_[this.eventsType_].events
      this.resultEventsFilter_ = this.events_
    }
  }

  onScroll() {
    if (window.scrollY + window.innerHeight >= document.body.clientHeight) {
      if (!this.searchDisabled_ && this.searchCursor_) { this.searchDisabled_ = true; this.searchForEvents() }
    }
  }

  onEventsTypeChanged() {
    this.searchCursor_ = ''
    Object.keys(this.eventsCtx_).forEach(key => {
      const ctx = this.eventsCtx_[key]
      ctx.events = ctx.Model.getCached()
    })
    const ctx = this.eventsCtx_[this.eventsType_]
    this.events_ = ctx.events
    this.resultEventsFilter_ = this.events_
    this.searchCount_ = ctx.Model.last_count
    this.searchCursor_ = ctx.Model.last_cursor
    sessionStorage.setItem('journal_event_type', this.eventsType_)
    this.initFilterList(ctx.Model)
  }

  async onStartSearch() {
    this.clearSearch()

    const now = DateTime.local()
    if (this.from_ > now) { this.from_ = now.startOf('day') }
    if (this.from_ > this.to_) { this.to_ = now.endOf('day') }

    try {
      this.searchCount_ = await this.eventsCtx_[this.eventsType_].Model.count(new Date(this.from_.toMillis()), new Date(this.to_.toMillis()))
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

      const ctx = this.eventsCtx_[this.eventsType_]
      const res = await ctx.Model.find(new Date(this.from_.toMillis()), new Date(this.to_.toMillis()), this.searchCursor_)
      ctx.events = ctx.Model.getCached()
      this.searchCursor_ = res.cursor
      this.events_ = ctx.events
      this.resultEventsFilter_ = this.events_
    } catch (err) {
      if (err.status === 401) { return m.route.set('/login', { redirect: '/journal' }) }
      this.status_.error = `Ошибка во время загрузки событий: ${err.message}`
    }
    m.render(element, m('i.fa.fa-search'))
    this.searchDisabled_ = false

    this.applySubFilter()
    m.redraw()
  }

  clearSearch() {
    this.searchCursor_ = ''
    this.selectedRow_ = null
    this.status_.clear()
    this.searchCount_ = 0

    const ctx = this.eventsCtx_[this.eventsType_]
    console.log(ctx.Model.getCached())
    ctx.Model.clearCache()
    ctx.events = ctx.Model.getCached()
    this.events_ = ctx.events
  }

  initFilterList(model) {
    model.loadTypeList().then(() => {
      this.eventTypeList_ = model.type_list
    })
    // this.AccessPointsList_ = []
    // model.loadAccessPointsList().then(() => {
    //   this.AccessPointsList_ = model.accessPoints_list
    // })
    this.accessPoint_.Model.loadAll().then(points => {
      let arr = []
      // this.AccessPointsList_ = accessPoint_.Model.accessPoints_list
      points.map(point => arr.push(point))
      this.AccessPointsList_ = arr
    })
    
    this.eventFilter =''
    this.accessPointFilter =''
    this.staffFilter =''
  }

  createDropdownFilter(prop) {
    return m('.input-group', [
      m('.input-group-prepend', m('span.input-group-text', prop.label)),
      m(DropdownInput, {
        values: this.staff_,
        current_value: this.staffFilter,
        on_input_cb: value => {
          this.staffFilter = value
          if(!!this.staffFilter) {
            this.onStafftSearch()
            this.applySubFilter()
          }
        },
          accept_new_values: true
      })
    ])
  }

  createFilter(prop) {
    return m('.input-group', [
      m('.input-group-prepend', m('span.input-group-text', prop.label)),
      m('select.custom-select', {
        onchange: m.withAttr('value', value => {this[prop.filterName] = value; this.applySubFilter()})
      }, [
        m('option', {value: '', selected: this[prop.filterName] === ''}, [prop.defaultText]),
        prop.optionsList.map((option) => {
          return m('option',
            {
              class : prop.filterName == 'eventFilter' ? 
                        option.type == 'REQUEST' ? 'text-primary' :
                          option.type == 'ALLOWED' ? 'text-success' :
                            option.type == 'FORBIDDEN' ? 'text-danger' : '' : ''
            },
            [
              option[prop.optTitle]
            ])
        })
      ])
    ])
  }

  applySubFilter() {
    let tempEvents = []
    this.events_.map(event => {
      if ((!this.eventFilter || this.eventFilter == event.reason) && (!this.accessPointFilter || this.accessPointFilter == event.access_point_uuid) && (!this.staffFilter || this.staffFilter == event.user_name)) {
        tempEvents.push(event)
      }
    })

    this.resultEventsFilter_ = tempEvents

    if (!this.searchDisabled_ && this.searchCursor_ && tempEvents.length < 50) {
      this.resultEventsFilter_ = tempEvents
      this.searchForEvents()
    }
  }

  createEventsTable() {    
    return m('table.table.table-sm.table-hover', { events_table: true, style: 'cursor: pointer;' }, [
      m('thead', { onclick: () => this.selectedRow_ = null }, m('tr', [
        headers.map(header => m('th.bg-white', { key: `header_${header}`, style: 'position: sticky; top: 0;' }, header))
      ])), // thead
      m('tbody', [
        this.resultEventsFilter_.map((event, idx) => {
          if (true) {
            if (this.selectedRow_ === idx) {
              return m('tr', {
                class: event.row_class,
                key: event.uuid
              }, m('td', { colspan: 5 }, m(EventCard, { event, on_close_cb: () => { this.selectedRow_ = null } })))
            } else {
              return m('tr', {
                key: event.uuid,
                class: event.row_class,
                onclick: clEvent => { this.selectedRow_ = idx; clEvent.stopPropagation() }
              }, [
                m('td.text-center', m('strong', this.searchCount_ - idx)),
                row.map(col => m('td', event[col]))
              ])
            } 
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
        m('form.w-100', { onsubmit: event => { event.preventDefault(); this.onStartSearch() } }, [
          m('.row', [
            m('.col-md-8', [ // 1-st col
              m('.form-row.align-items-center', [ // 1-st row
                m('.col-3', [
                  // Auto update
                  m('.custom-control.custom-switch', [
                    m('input', {
                      type: 'checkbox',
                      class: 'custom-control-input',
                      id: 'auto_update_check',
                      checked: this.autoUpdate_,
                      onclick: () => { this.toggleAutoUpdate() }
                    }),
                    m('label.custom-control-label', { for: 'auto_update_check' }, 'Авто обновление'),
                  ]),
                ]),

                  // Access events radio
                m('.col-md-auto', [
                  m('.custom-control.custom-radio.custom-control-inline', { style: this.autoUpdate_ ? 'display: none' : '' }, [
                    m('input.custom-control-input', {
                      type: 'radio',
                      id: 'access_radio',
                      checked: this.eventsType_ === 'access',
                      onchange: event => {
                        if (event.target.checked) { this.eventsType_ = 'access' }
                        this.onEventsTypeChanged()
                      }
                    }),
                    m('label.custom-control-label', { for: 'access_radio' }, 'Доступ'),
                  ])
                ]),

                // Audit events radio
                m('.col-md-auto', [
                  m('.custom-control.custom-radio.custom-control-inline', { style: this.autoUpdate_ ? 'display: none' : '' }, [
                    m('input.custom-control-input', {
                      type: 'radio',
                      id: 'audit_radio',
                      checked: this.eventsType_ === 'audit',
                      onchange: event => {
                        if (event.target.checked) { this.eventsType_ = 'audit' }
                        this.onEventsTypeChanged()
                      }
                    }),
                    m('label.custom-control-label', { for: 'audit_radio' }, 'Аудит'),
                  ])
                ]),
      
                // Notification events radio
                m('.col-md-auto', [
                  m('.custom-control.custom-radio.custom-control-inline', { style: this.autoUpdate_ ? 'display: none' : '' }, [
                    m('input.custom-control-input', {
                      type: 'radio',
                      id: 'notification_radio',
                      checked: this.eventsType_ === 'notification',
                      onchange: event => {
                        if (event.target.checked) { this.eventsType_ = 'notification' }
                        this.onEventsTypeChanged()
                      }
                    }),
                    m('label.custom-control-label', { for: 'notification_radio' }, 'Оповещения'),
                  ]),
                ]),

                m('.col-md', [
                  // Date from
                  m('.input-group', { style: this.autoUpdate_ ? 'display: none' : 'width: auto' }, [
                    m('.input-group-prepend', m('span.input-group-text', 'с')),
                    m('.dropdown#from_date.flex-grow-1', [
                      m('input.form-control', {
                        type: 'text',
                        disabled: this.buttonsDisabled_ || this.searchDisabled_,
                        value: this.from_.toFormat('DDD t'),
                        oninput: event => event.stopPropagation(),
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
                ]),
                m('.col-md', [
                  // Date to
                  m('.input-group', { style: this.autoUpdate_ ? 'display: none' : 'width: auto' }, [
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
                ]),

              ]),
              // end 1-st row

              // 2-st row
              m('#subFilterRow.collapse', 
                m('.form-row.mt-3', { style: this.autoUpdate_ ? 'display: none' : '' }, [
                  m('.col-md', 
                    this.createFilter({label : 'Событие', filterName : 'eventFilter', defaultText : 'все события', optionsList : this.eventTypeList_, optValue : 'reason', optTitle : 'description'})
                  ),
                  m('.col-md', { style: this.eventsType_ != 'access' ? 'display: none' : '' },
                    this.createFilter({label : 'Точка прохода', filterName : 'accessPointFilter', defaultText : 'все точки прохода', optionsList : this.AccessPointsList_, optValue : 'uuid', optTitle : 'name'})
                  ),
                  m('.col-md', { style: this.eventsType_ != 'access' ? 'display: none' : '' },
                    this.createDropdownFilter({label : 'Персонал'}),
                  ),
                ])
              )
              // end 2-st row
            ]),
            // end 1-st col
            
            // 2-nd col
            // Control buttons
            m('.col-md', { style: this.autoUpdate_ ? 'display: none' : '' }, [
              m('button#subfilter_btn.btn.btn-outline-secondary.mr-3', {
                'type': 'button',
                'data-toggle': 'collapse',
                'data-target': '#subFilterRow',
                'aria-expanded': 'false',
                'aria-controls': 'subFilterRow',

                onclick : () => this.showSubFilter_ = !this.showSubFilter_
              }, this.showSubFilter_ ? m('i.fa.fa-caret-up') : m('i.fa.fa-caret-down')),
              m('button#search_btn.btn.btn-outline-success', {
                type: 'submit',
                disabled: this.buttonsDisabled_ || this.searchDisabled_,
              }, m('i.fa.fa-search'))
            ]),
            // end 2-nd col
          ]),

        ]), // form
      ]),
      this.createEventsTable()
    ])
  }
}
