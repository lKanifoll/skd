import m from 'mithril'
import { DateTime } from 'luxon'
import AuditEventModel from '../../models/audit-event'
import AccessEventModel from '../../models/access-event'
import NotificationEventModel from '../../models/notification-event'
import AccessPoints from '../../models/access-point-v2/access-point'
import AuthUserModel from '../../models/auth-user'
import StaffModel from '../../models/staff'
import VpnMember from '../../models/vpn-members'
import DropdownInput from '../dropdown-input'
import DropdownInputSearch from '../dropdown-input-search'
import EventCard from '../event-card'
import Status from '../status'
import AuthService from '../../services/auth'
import sse from '../../services/sse-listener'
import DateTimeInput from '../date-time/date-time-input'
import AlertSound from './alert-sound'
import VisitorModel from '../../models/visitor'

const HEADERS = ['#', 'Время', 'Событие', 'Объект действия', 'Кто совершил']
const ROW = ['date_time_string', 'type', 'href', 'author_link']

const MAX_AUTO_UPDATE_EVENTS = 300

export default class Journal {
  constructor() {
    this.autoUpdate_ = false
    this.buttonsDisabled_ = false
    this.searchDisabled_ = false
    this.searchStoped_ = false

    this.onListenerError_ = err => { this.status_.error = `Ошибка при получении событий: ${err.message}` }
    this.onListenerConnect_ = () => { this.status_.success = 'Соединение установлено' }

    this.eventsCtx_ = {
      [AccessEventModel.TYPE]: { events: [], Model: AccessEventModel, on_event: message => this.onAccessEvent(message) },
      [AuditEventModel.TYPE]: { events: [], Model: AuditEventModel, on_event: message => this.onAuditOrNotificationEvent(message, AuditEventModel) },
      [NotificationEventModel.TYPE]: { events: [], Model: NotificationEventModel, on_event: message => this.onAuditOrNotificationEvent(message, NotificationEventModel) },
    }

    this.eventsType_ = AccessEventModel.TYPE

    this.events_ = []
    this.status_ = new Status()
    this.from_ = DateTime.local().startOf('day')
    this.to_ = DateTime.local().endOf('day')
    this.searchCursor_ = ''
    this.searchCount_ = 0

    this.eventTypeList_ = []
    this.accessPointsList_ = []
    this.usersList_ = []
    this.controllersList_ = []
    this.staff_ = []
    this.visitors_ = []

    this.showSubFilter_ = false
    this.autoFilter = []
    this.eventFilter = []
    this.accessPointFilter = []
    this.staffFilter = []
    this.visitorsFilter = []
    this.actionUserFilter = ''
    this.controllersFilter = ''
    this.userType = 'staff'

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

    this.dd_values_list_ = []
    this.search_staff_value_ = ''
    this.search_visitors_value_ = ''
    this.search_accessPoint_value_ = ''
    this.export_ = false
    this.autoEventsCount_ = 0

    this.soundComp = null
    this.sound = false
    this.alertType_ = ''
    this.alertId_ = null
  }

  oninit() {
    const from = sessionStorage.getItem('journal_from')
    if (from !== null) { this.from_ = DateTime.fromMillis(parseInt(from, 10)) }
    const to = sessionStorage.getItem('journal_to')
    if (to !== null) { this.to_ = DateTime.fromMillis(parseInt(to, 10)) }
    this.eventsType_ = sessionStorage.getItem('journal_event_type') || AccessEventModel.TYPE

    const ctx = this.eventsCtx_[this.eventsType_]
    if (ctx.Model.last_count && ctx.Model.last_count >= ctx.Model.getCached()) {
      this.events_ = ctx.Model.getCached()
      this.searchCount_ = ctx.Model.last_count
      this.searchCursor_ = ctx.Model.last_cursor
    }

    this.initFilterList(ctx.Model)
    AccessPoints.loadAll().then(points => {
      this.accessPointsList_ = points
      return AuthUserModel.loadAll()
    })
      .then(users_list => {
        users_list.forEach((user, idx) => {
          this.usersList_.push({
            login: user.login,
            role: user.role
          })
          if (user.user.length > 0) {
            StaffModel.load(user.user).then((staff) => {
              this.usersList_[idx].fullname = `${user.login} (${staff.surname} ${staff.name} ${staff.second_name})`
            })
          } else {
            this.usersList_[idx].fullname = user.login
          }
        })

        return VpnMember.loadAll()
      })
      .then(members_list => {
        this.controllersList_ = members_list.members
        return ctx.Model.loadTypeList()
      })
      .then(() => {
        const flag = sessionStorage.getItem('journal_auto_update')
        if (flag) {
          this.autoUpdate_ = !(flag === 'true')
          this.toggleAutoUpdate()
        }
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/journal' }); return }
        this.status_.error = `Ошибка во время загрузки точек доступа: ${err.message}`
      })
  }

  oncreate() {
    if (!AuthService.token) { m.route.set('/login', { redirect: '/journal' }); return }

    window.addEventListener('scroll', this.onScrollCb_)
    document.body.addEventListener('click', this.onClick_)

    document.getElementById('search_btn').focus()

    const element = document.getElementById('journal_status_container')
    if (element) { m.mount(element, this.status_) }

    for (const key in this.eventsCtx_) {
      this.eventsType_ = this.eventsCtx_[key].Model.TYPE
      this.clearSearch()
    }
    this.eventsType_ = sessionStorage.getItem('journal_event_type') || AccessEventModel.TYPE
  }

  onupdate() {
    if (!AuthService.token) { m.route.set('/login', { redirect: '/journal' }) }
  }

  onremove() {
    document.body.removeEventListener('click', this.onClick_)
    window.removeEventListener('scroll', this.onScrollCb_)

    Object.keys(this.eventsCtx_).forEach(key => {
      sse.unsubscribe(key, this.eventsCtx_[key].on_event)
    })

    sse.unsubscribe('error', this.onListenerError_)
    sse.unsubscribe('connect', this.onListenerConnect_)
  }

  onAccessEvent(message) {
    let event
    try {
      event = new AccessEventModel(JSON.parse(message))
    } catch (err) {
      this.status_.error = `Ошибка при обработке события: ${err.message}`
      return
    }

    if (this.events_.length > MAX_AUTO_UPDATE_EVENTS) { this.events_.pop() }

    this.events_ = this.events_.filter(event_ => (this.autoFilter.length === 0 || this.autoFilter.findIndex(item => item.val === event_.access_point_uuid) !== -1))

    if (this.applyAutoFilter(event)) {
      // Glue events if needed
      if (!this.events_.find((item, idx) => {
        if (item.uuid === event.uuid) { this.events_[idx] = event; return true }
        return false
      })) {
        // start fix for #14450
        if (event.reason === 'ACCESS REQUEST') {
          if (event.identification_method === 'multi_factor') {
            this.events_.unshift(event)
            if (this.selectedRow_ === null) { this.selectedRow_ = 0 } else if (this.selectedRow_ !== 0) { this.selectedRow_ += 1 }
          }
        } else {
          this.events_.unshift(event)
          if (this.selectedRow_ === null) { this.selectedRow_ = 0 } else if (this.selectedRow_ !== 0) { this.selectedRow_ += 1 }
        }
        // end fix for #14450
      } else {
        ++this.autoEventsCount_
      }
    }

    this.searchCount_ = this.events_.length

    m.redraw()
  }

  onAuditOrNotificationEvent(message, Model) {
    let event
    try {
      event = new Model(JSON.parse(message))
    } catch (err) {
      this.status_.error = `Ошибка при обработке события: ${err.message}`
      return
    }

    if (this.events_.length > MAX_AUTO_UPDATE_EVENTS) { this.events_.pop() }
    this.events_.unshift(event)

    this.events_ = this.events_.filter(event_ => (this.autoFilter.length === 0 || this.autoFilter.findIndex(item => item.val === event_.access_point_uuid) !== -1))

    this.searchCount_ = this.events_.length

    if (this.selectedRow_ === null) { this.selectedRow_ = 0 } else if (this.selectedRow_ !== 0) { this.selectedRow_ += 1 }

    ++this.autoEventsCount_

    m.redraw()
  }

  onAudioAlert() {
    this.soundComp = m(AlertSound, {
      alertType: this.alertType_ ? this.alertType_ : '',
      process: this.sound ? 'play' : 'pause',
      on_play_cb: (value) => { this.sound = value }
    })
    return this.soundComp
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
    this.eventsForFiltering = [...this.events_]
  }

  async onStaffSearch() {
    const [surname, name] = this.search_staff_value_.trim().split(' ')
    const search = { surname, name }

    try {
      const res = await StaffModel.multiSearch(search)
      this.staff_ = res.staff.slice(0).map(staff => `${staff.surname} ${staff.name} ${staff.second_name}`)
    } catch (err) {
      if (err.status === 401) { m.route.set('/login', { redirect: '/journal' }); return }
      this.status_.error = `Ошибка поиска: ${err.message}`
    }
  }

  async onVisitorsSearch() {
    const [surname, name] = this.search_visitors_value_.trim().split(' ')
    const search = { surname, name }

    try {
      const res = await VisitorModel.multiSearch(search)
      this.visitors_ = res.visitors.slice(0).map(visitor => `${visitor.surname} ${visitor.name} ${visitor.second_name}`)
    } catch (err) {
      if (err.status === 401) { m.route.set('/login', { redirect: '/journal' }); return }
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
        this.eventTypeList_ = []
        for (const key of keys) {
          const ctx = this.eventsCtx_[key]

          await ctx.Model.loadTypeList()

          const res = await ctx.Model.find(ts)
          ctx.events = res.events
          this.mergeEvents()

          this.searchCount_ = this.events_.length
          sse.subscribe(key, this.eventsCtx_[key].on_event)
        }

        sse.subscribe('error', this.onListenerError_)
        sse.subscribe('connect', this.onListenerConnect_)
        this.autoEventsCount_ = this.events_.length
      } catch (err) {
        if (err.status === 401) { m.route.set('/login', { redirect: '/journal' }); return }
        this.status_.error = `Ошибка во время загрузки событий: ${err.message}`
        this.autoUpdate_ = false
      }
      m.redraw()
    } else {
      sse.unsubscribe('error', this.onListenerError_)
      sse.unsubscribe('connect', this.onListenerConnect_)
      Object.keys(this.eventsCtx_).forEach(key => {
        const ctx = this.eventsCtx_[key]
        sse.unsubscribe(key, ctx.on_event)
        ctx.Model.clearCache()
        ctx.events = ctx.Model.getCached()
      })
      this.buttonsDisabled_ = false
      this.status_.clear()
      this.events_ = this.eventsCtx_[this.eventsType_].events
      this.initFilterList(this.eventsCtx_[this.eventsType_].Model)
    }
  }

  onScroll() {
    if (window.scrollY + window.innerHeight >= document.body.offsetHeight) {
      if (!this.searchDisabled_ && !this.export_ && this.searchCursor_) { this.searchForEvents() }
    }
  }

  onEventsTypeChanged() {
    this.searchCursor_ = ''
    if (!this.export_) { m.render(document.getElementById('search_btn'), m('i.fa.fa-search')) }
    Object.keys(this.eventsCtx_).forEach(key => {
      const ctx = this.eventsCtx_[key]
      ctx.events = ctx.Model.getCached()
    })
    const ctx = this.eventsCtx_[this.eventsType_]
    this.events_ = ctx.events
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
      if (err.status === 401) { m.route.set('/login', { redirect: '/journal' }); return }
      this.status_.error = `Ошибка во время поиска событий: ${err.message}`
    }

    m.redraw()
  }

  async searchForEvents() {
    this.searchDisabled_ = true

    const element = !this.export_ ? document.getElementById('search_btn') : null
    try {
      if (!this.export_) { m.render(element, m('span.spinner-grow.spinner-grow-sm')) }

      const ctx = this.eventsCtx_[this.eventsType_]
      const res = await ctx.Model.find(new Date(this.from_.toMillis()), new Date(this.to_.toMillis()), this.searchCursor_)
      if (this.searchStoped_) {
        ctx.Model.clearCache()
        this.searchStoped_ = false
      } else if (this.searchDisabled_) {
        ctx.events = ctx.Model.getCached()
        this.searchCursor_ = res.cursor
        this.events_ = ctx.events
      }
    } catch (err) {
      if (err.status === 401) { m.route.set('/login', { redirect: '/journal' }); return }
      this.status_.error = `Ошибка во время загрузки событий: ${err.message}`
      this.searchCursor_ = ''
    }
    if (!this.export_) { m.render(element, m('i.fa.fa-search')) }
    if (this.searchDisabled_) {
      this.searchDisabled_ = false
      this.applySubFilter()
      if (this.eventsType_ === 'access' && this.showSubFilter_ && this.staffFilter.length === 0 && this.visitorsFilter.length === 0) {
        this.events_ = this.events_.filter(event => event.user_type === this.userType
          // Используется для старых событий без userType = staff
          || (this.userType === 'staff' && !event.user_type))
      }
    }

    m.redraw()
  }

  onStopSearch() {
    this.searchDisabled_ = false
    this.buttonsDisabled_ = false
    this.searchStoped_ = true
    this.eventsCtx_[this.eventsType_].Model.clearCache()
  }

  async onExport() {
    await this.onStartSearch()
    do {
      await this.searchForEvents()
    } while (this.searchCursor_)

    const rows = ['\uFEFF']
    const exportMap = this.events_.length ? this.events_[0].export_map : {}
    // Header
    const header = ['Дата/время', ...Object.values(exportMap)]
    rows.push(`${header.join(';')}\n`)
    // Events
    const fields = [...Object.keys(exportMap)]
    this.events_.forEach(event => {
      const ts = DateTime.fromMillis(event.timestamp).toFormat('dd.MM.yyyy HH:mm:ss;')
      event.humanType_ = event.humanType_.replace(/[\n\t]/, ' ')
      rows.push(`${ts + fields.map(col => {
        if (col === 'reason') { return event[col].replace(/[\n\t]/, ' ') }
        return `${event[col]}`
      }).join(';')}\n`)
    })

    const file = new Blob(rows, { endings: 'native', type: 'binary' })

    const url = window.URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = `${this.eventsType_}_events_export_${DateTime.local().toFormat('dd.MM.yyyy__HH:mm')}.csv`
    document.body.append(link)
    link.click()
    window.setImmediate(() => {
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
    })

    this.clearSearch()
    this.export_ = false
    m.redraw()
  }

  clearSearch() {
    this.searchCursor_ = ''
    this.selectedRow_ = null
    this.status_.clear()
    this.searchCount_ = 0

    const ctx = this.eventsCtx_[this.eventsType_]
    ctx.Model.clearCache()
    ctx.events = ctx.Model.getCached()
    this.events_ = ctx.events
    this.resultEventsFilter_ = []
  }

  initFilterList(model) {
    model.loadTypeList().then(() => {
      this.eventTypeList_ = model.type_list
      m.redraw()
    })

    this.notAppliedSubFilter_ = true
    this.autoFilter = []
    this.eventFilter = []
    this.accessPointFilter = []
    this.staffFilter = []
    this.visitorsFilter = []
    this.actionUserFilter = ''
    this.controllersFilter = ''
  }

  applySubFilter() {
    this.events_ = this.events_.filter(event => (this.eventFilter.length === 0 || this.eventFilter.findIndex(item => item.val === event[event.constructor.TYPE_FILTER_PROP]) !== -1)
          && (this.accessPointFilter.length === 0 || this.accessPointFilter.findIndex(item => item.val === event.access_point_uuid) !== -1)
          && (this.staffFilter.length === 0 || this.staffFilter.findIndex(item => item.val === event.user_name) !== -1)
          && (this.visitorsFilter.length === 0 || this.visitorsFilter.findIndex(item => item.val === event.user_name) !== -1)
          && (!this.actionUserFilter || this.actionUserFilter === event.author_name)
          && (!this.controllersFilter || this.controllersFilter === event.controller))
    if (!this.searchDisabled_ && this.searchCursor_ && this.events_.length < 50) {
      this.searchForEvents()
    }
    this.notAppliedSubFilter_ = (this.eventFilter.length === 0 && this.accessPointFilter.length === 0 && this.staffFilter.length === 0 && !this.actionUserFilter && !this.controllersFilter)
  }

  applyAutoFilter(event) {
    return (this.autoFilter.length === 0 || this.autoFilter.findIndex(item => item.val === event.access_point_uuid) !== -1)
  }

  createDropdownFilter(prop) {
    return m('.input-group', [
      m('.input-group-prepend', m('span.input-group-text', prop.label)),
      m(DropdownInput, {
        values: this.staff_,
        current_value: this.staffFilter,
        on_input_cb: value => {
          this.staffFilter = value
          if (this.staffFilter) {
            this.onStaffSearch()
            this.onStartSearch()
          }
        },
        accept_new_values: true
      })
    ])
  }

  createNewDropdownFilter(prop) {
    return m(DropdownInputSearch, {
      val_cell: prop.val_cell || '',
      title_cell: prop.title_cell || '',
      optionsList: prop.optionsList,
      current_value: this[prop.filterName],
      search_value: this[prop.search_value],
      func_mode_: prop.func_mode,
      input_label_: prop.label,
      list_name: prop.filterName,
      on_input_cb: value => {
        this[prop.search_value] = value
        if (prop.funcSearch && this[prop.search_value]) {
          this[prop.funcSearch]()
        }
      },
      on_input_cb_2: value => {
        this[prop.filterName] = value
        if (prop.filterName === 'autoFilter') {
          this.events_ = this.eventsForFiltering.filter(event => (this.autoFilter.length === 0 || this.autoFilter.findIndex(item => item.val === event.access_point_uuid) !== -1))
        }
      },
      accept_new_values: true
    })
  }

  createFilter(prop) {
    const getClass = option => {
      let cls = ''
      if (prop.filterName === 'eventFilter') {
        switch (option.type) {
          case 'REQUEST': cls = 'text-primary'; break
          case 'ALLOWED': cls = 'text-success'; break
          case 'FORBIDDEN': cls = 'text-danger'; break
          default: break
        }
      }

      return cls
    }

    return m('.input-group', [
      m('.input-group-prepend', m('span.input-group-text', prop.label)),
      m('select.custom-select', {
        onchange: event => { this[prop.filterName] = event.target.value },
      }, [
        m('option', { value: '', selected: this[prop.filterName] === '' }, [prop.defaultText]),
        prop.optionsList.map(option => m('option',
          {
            value: option[prop.optValue],
            class: getClass()
          }, option[prop.optTitle]))
      ])
    ])
  }

  createEventsTable() {
    return m('table.table.table-sm.table-hover', { events_table: true, style: 'cursor: pointer;' }, [
      m('thead', { onclick: () => { this.selectedRow_ = null } }, m('tr', [
        HEADERS.map(header => m('th.bg-white', { key: `header_${header}`, style: 'position: sticky; top: 0;' }, header))
      ])), // thead
      m('tbody', [
        this.export_
          ? null
          : this.events_.map((event, idx) => {
            if (this.selectedRow_ === idx) {
              return m('tr', {
                class: event.row_class,
                key: event.uuid
              }, m('td', { colspan: 5 }, m(EventCard, { event, on_close_cb: () => { this.selectedRow_ = null } })))
            }

            return m('tr', {
              key: event.uuid,
              class: event.row_class,
              style: event.is_incorrect_date_time ? 'border: 2px solid red' : '',
              onclick: clEvent => { this.selectedRow_ = idx; clEvent.stopPropagation() }
            }, [
              m('td', {
                class: (this.autoUpdate_ || this.notAppliedSubFilter_) ? 'text-center' : ''
              }, (this.autoUpdate_ || this.notAppliedSubFilter_) ? m('strong', this.autoUpdate_ ? this.autoEventsCount_ - idx : this.searchCount_ - idx) : ''),
              ROW.map((col, ind) => m('td', ind === 1 ? m('div', { style: 'max-width: 600px;' }, event[col]) : event[col]))
            ])
          }), // map
        ((this.searchDisabled_ || this.export_) && !this.autoUpdate_)
          ? m('tr.text-center', m('td', { colspan: 6 }, m('.spinner-border.spinner-border-sm')))
          : null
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
            m('.col-sm', [ // 1-st col
              m('.form-row.align-items-center', [ // 1-st row
                m('.col-md-4.col-lg-3.col-xl-2.mb-2.mb-lg-0', [
                  // Auto update
                  m('.custom-control.custom-switch', [
                    m('input', {
                      type: 'checkbox',
                      class: 'custom-control-input',
                      id: 'auto_update_check',
                      checked: this.autoUpdate_,
                      onclick: () => { this.toggleAutoUpdate() }
                    }),
                    m('label.custom-control-label', { for: 'auto_update_check' }, 'Автообновление'),
                  ]),
                ]),
                m('.col-xl-4.mb-2', { style: this.autoUpdate_ ? '' : 'display: none' }, this.createNewDropdownFilter({
                  label: 'Точка прохода',
                  func_mode: 'searchInput, multiselect',
                  optionsList: this.accessPointsList_,
                  val_cell: 'uuid',
                  title_cell: 'name',
                  filterName: 'autoFilter',
                  search_value: 'search_accessPoint_value_'
                })),

                m('.col-md-8.col-lg-9.col-xl-4.mb-2.mb-xl-0', m('.switch-field', { style: this.autoUpdate_ ? 'display: none' : '' }, [
                  Object.keys(this.eventsCtx_).map(key => m('.switch', [
                    m('input', {
                      type: 'radio',
                      id: `${this.eventsCtx_[key].Model.TYPE}_radio`,
                      checked: this.eventsType_ === this.eventsCtx_[key].Model.TYPE,
                      onchange: event => {
                        if (this.searchDisabled_) this.onStopSearch()
                        if (event.target.checked) { this.eventsType_ = this.eventsCtx_[key].Model.TYPE }
                        this.onEventsTypeChanged()
                      }
                    }),
                    m('label', { for: `${this.eventsCtx_[key].Model.TYPE}_radio` }, this.eventsCtx_[key].Model.UI_NAME)
                  ]))
                ])),

                m('.col-md-6.col-xl-3.mb-2.mb-md-0', [
                  // Date from
                  m('.input-group.with-prepend', { style: this.autoUpdate_ ? 'display: none' : '' }, [
                    m('.input-group-prepend', m('span.input-group-text', 'с')),
                    m(DateTimeInput, {
                      date_time: this.from_,
                      on_change: dt => {
                        this.from_ = dt
                        sessionStorage.setItem('journal_from', this.from_.toMillis())
                      }
                    })
                  ]),
                ]),
                m('.col-md-6.col-xl-3', [
                  // Date to
                  m('.input-group.with-prepend', { style: this.autoUpdate_ ? 'display: none' : '' }, [
                    m('.input-group-prepend', m('span.input-group-text', 'по')),
                    m(DateTimeInput, {
                      date_time: this.to_,
                      on_change: dt => {
                        this.to_ = dt
                        sessionStorage.setItem('journal_to', this.to_.toMillis())
                      }
                    })
                  ]),
                ]),

              ]),
              // end 1-st row

              // 2-st row
              m('#subFilterRow.collapse',
                m('.form-row.mt-2', { style: this.autoUpdate_ ? 'display: none' : '' }, [
                  m('#event_filter.col-xl-3.mb-2.mb-xl-0', this.createNewDropdownFilter({
                    label: 'Событие',
                    func_mode: 'multiselect',
                    optionsList: this.eventTypeList_,
                    filterName: 'eventFilter',
                    val_cell: this.eventsType_ === NotificationEventModel.TYPE ? 'type' : 'reason',
                    title_cell: 'description',
                    search_value: 'search_accessPoint_value_'
                  })),
                  m('#access_point_filter.col-xl-3.mb-2.mb-xl-0', { style: this.eventsType_ !== 'access' ? 'display: none' : '' }, this.createNewDropdownFilter({
                    label: 'Точка прохода',
                    func_mode: 'searchInput, multiselect',
                    optionsList: this.accessPointsList_,
                    val_cell: 'uuid',
                    title_cell: 'name',
                    filterName: 'accessPointFilter',
                    search_value: 'search_accessPoint_value_'
                  })),
                  m('#action_user_filter.col-xl-3.mb-2.mb-xl-0', { style: this.eventsType_ !== 'audit' ? 'display: none' : '' }, this.createFilter({
                    label: 'Кто совершил',
                    filterName: 'actionUserFilter',
                    defaultText: 'все пользователи',
                    optionsList: this.usersList_,
                    optValue: 'login',
                    optTitle: 'fullname'
                  })),
                  m('#controllers_filter.col-xl-3.mb-2.mb-xl-0', { style: this.eventsType_ !== 'notification' ? 'display: none' : '' }, this.createFilter({
                    label: 'Объект',
                    filterName: 'controllersFilter',
                    defaultText: 'все объекты',
                    optionsList: this.controllersList_,
                    optValue: 'serial_',
                    optTitle: 'serial_'
                  })),
                  this.eventsType_ === 'access' && m('.switch-field.ml-1.mb-1', [
                    m('.switch', [
                      m('input', {
                        type: 'radio',
                        id: 'staff_filter_radio',
                        checked: this.userType === 'staff',
                        onchange: () => {
                          this.userType = 'staff'
                          this.visitorsFilter.length = 0
                        }
                      }),
                      m('label', { for: 'staff_filter_radio' }, 'Персонал')
                    ]),
                    m('.switch', [
                      m('input', {
                        type: 'radio',
                        id: 'visitors_filter_radio',
                        checked: this.userType === 'visitor',
                        onchange: () => {
                          this.userType = 'visitor'
                          this.staffFilter.length = 0
                        }
                      }),
                      m('label', { for: 'visitors_filter_radio' }, 'Посетители')
                    ])]),
                  m('#staff_filter.col-xl-3.mb-2.mb-xl-0', { style: this.eventsType_ !== 'access' ? 'display: none' : '' },
                    this.userType === 'staff' && this.createNewDropdownFilter({
                      func_mode: 'searchInput, multiselect',
                      optionsList: this.staff_,
                      filterName: 'staffFilter',
                      search_value: 'search_staff_value_',
                      funcSearch: 'onStaffSearch'
                    }),
                    this.userType === 'visitor' && this.createNewDropdownFilter({
                      func_mode: 'searchInput, multiselect',
                      optionsList: this.visitors_,
                      filterName: 'visitorsFilter',
                      search_value: 'search_visitors_value_',
                      funcSearch: 'onVisitorsSearch'
                    })),
                ])),
              // end 2-st row
            ]),
            // end 1-st col

            // 2-nd col
            // Control buttons
            m('.col-sm-auto', { style: this.autoUpdate_ ? 'display: none' : '' }, [
              m(`button#subfilter_btn.btn.${this.showSubFilter_ ? 'btn-outline-secondary' : 'btn-secondary'}.mr-3`, {
                type: 'button',
                title: this.showSubFilter_ ? 'Скрыть фильтры' : 'Фильтры результатов поиска',
                'data-toggle': 'collapse',
                'data-target': '#subFilterRow',
                'aria-expanded': 'false',
                'aria-controls': 'subFilterRow',

                onclick: () => { this.showSubFilter_ = !this.showSubFilter_ }
              }, m('i.fas.fa-filter')),
              m('button#search_btn.btn.btn-outline-success.mr-1', {
                type: 'submit',
                title: 'Начать поиск',
                disabled: this.buttonsDisabled_ || this.searchDisabled_ || this.export_,
              }, m('i.fa.fa-search')),
              m('button#export_btn.btn.btn-outline-dark', {
                type: 'button',
                title: 'Экспорт событий',
                disabled: this.buttonsDisabled_ || this.searchDisabled_ || this.export_,
                onclick: () => { this.export_ = true; this.onExport() }
              }, m('i.fas.fa-download'))
            ]),
            // end 2-nd col

          ]), // navbar
        ]), // form
      ]),
      m('.overflow-auto-x', this.createEventsTable())
    ])
  }
}
