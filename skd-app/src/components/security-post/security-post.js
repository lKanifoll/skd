import m from 'mithril'
import { DateTime } from 'luxon'
import AuditEventModel from '../../models/audit-event'
import AccessEventModel from '../../models/access-event'
import NotificationEventModel from '../../models/notification-event'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import DropdownInputSearch from '../dropdown-input-search'
import listener from '../../services/sse-listener'
import StaffModel from '../../models/staff'
import ImageModel from '../../models/image'

const MAX_AUTO_UPDATE_EVENTS = 10
// const new_employee_event = {}

export default class SecurityPost {
  constructor() {
    this.eventsCtx_ = {
      [AccessEventModel.TYPE]: { events: [], Model: AccessEventModel, on_event: message => this.onAccessEvent(message) },
      [AuditEventModel.TYPE]: { events: [], Model: AuditEventModel, on_event: message => this.onAuditOrNotificationEvent(message, AuditEventModel) },
      [NotificationEventModel.TYPE]: { events: [], Model: NotificationEventModel, on_event: message => this.onAuditOrNotificationEvent(message, NotificationEventModel) },
    }
    this.accessPointsList_ = []
    this.employees_events_ = []
    this.events_ = []
    this.last_event_ = {}

    this.searchCount_ = 0
    this.autoEventsCount_ = 0

    this.accessPointFilter = []
    this.search_accessPoint_value_ = ''

    this.last_uuid_ = null
    this.last_employee_ = new StaffModel()

    this.erroreMessage_ = ''
    this.demo_persone_ = null
    this.demo_image_ = null

    this.showSetttings_ = false
  }

  oninit() {
    AccessPointsFactory.loadAll().then(points => {
      this.accessPointsList_ = points
    }).then(() => {
      this.onStart()
    }).catch(err => {
      if (err.status === 401) { m.route.set('/login', { redirect: '/security_post' }); return }
      this.status_.error = `Ошибка во время загрузки точек доступа: ${err.message}`
    })
  }

  oncreate() {
    // StaffModel.load('8d893c90-71db-11eb-98d1-cf040e72b230')
    //   .then(employee => {
    //     this.demo_persone_ = employee
    //     return ImageModel.load(this.demo_persone_.uuid)
    //   })
    //   .then(image => {
    //     this.demo_image_ = image
    //   })
    //   .catch(err => {
    //     if (err.status === 401) { m.route.set('/login'); return }
    //     if (err.status !== 404) { this.status_.error = `Ошибка при загрузке фото: ${err.message}` }
    //     this.createImage()
    //   })
  }

  onupdate() {
    // if (this.last_uuid_ && this.last_uuid_ !== this.last_employee_.uuid) {
    //   this.last_event_ = this.events_[0]
    //   StaffModel.load(this.last_uuid_)
    //     .then(employee => {
    //       this.last_employee_ = employee
    //       this.crossEmployeeEvent(employee)
    //       return ImageModel.load(this.last_employee_.uuid)
    //     }).then(image => {
    //       this.employees_events_[0].image_data = image.image_data
    //     }).catch(err => {
    //       console.log(err)
    //     })
    // }
  }

  async onStart() {
    const ts = new Date(DateTime.local().startOf('day').toMillis())
    try {
      const ctx = this.eventsCtx_[AccessEventModel.TYPE]
      const res = await ctx.Model.find(ts)
      ctx.events = res.events

      listener.subscribe(AccessEventModel.TYPE, this.eventsCtx_[AccessEventModel.TYPE].on_event)
      listener.subscribe('error', this.onListenerError_)
      listener.subscribe('connect', this.onListenerConnect_)
    } catch (error) {
      if (error.status === 401) { m.route.set('/login', { redirect: '/journal' }); return }
      this.status_.error = `Ошибка во время загрузки событий: ${error.message}`
      this.autoUpdate_ = false
    }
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
      },
      accept_new_values: true
    })
  }

  crossEmployeeEvent(user_uuid) {
    const employee_event = {}

    StaffModel.load(user_uuid)
      .then(employee => {
        this.last_employee_ = employee
        employee_event.employee = employee
        return ImageModel.load(this.last_employee_.uuid)
      }).then(image => {
        employee_event.image_data = image.image_data
      }).catch(err => {
        this.erroreMessage_ = err
      })

    return employee_event
  }

  onAccessEvent(message) {
    let event
    try {
      event = new AccessEventModel(JSON.parse(message))
    } catch (err) {
      this.status_.error = `Ошибка при обработке события: ${err.message}`
      return
    }
    if (this.accessPointFilter[0] && this.accessPointFilter[0].val === event.access_point_uuid) {
      if (this.employees_events_.length > MAX_AUTO_UPDATE_EVENTS) { this.employees_events_.pop() }
      // Glue events if needed
      const findEvent = this.employees_events_.find((item, idx) => {
        if (item.event.uuid === event.uuid) {
          this.employees_events_[idx].event = event
          return true
        }
        return false
      })
      if (!findEvent) {
        // console.log(event)
        this.last_uuid_ = event.user_uuid
        const emp = this.crossEmployeeEvent(event.user_uuid)
        emp.event = event
        this.last_event_ = event
        // this.events_.unshift(event)
        this.employees_events_.unshift(emp)
        // if (this.selectedRow_ === null) { this.selectedRow_ = 0 } else if (this.selectedRow_ !== 0) { this.selectedRow_ += 1 }
      } else {
        ++this.autoEventsCount_
      }

      this.searchCount_ = this.employees_events_.length

      // console.log(this.employees_events_)
    }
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
    this.searchCount_ = this.events_.length

    // if (this.selectedRow_ === null) { this.selectedRow_ = 0 } else if (this.selectedRow_ !== 0) { this.selectedRow_ += 1 }

    ++this.autoEventsCount_

    m.redraw()
  }

  settingsBlock() {
    return m('.border.rounded.bg-white.px-3.pt-3.shadow', {
      style: 'position: absolute; left: 15px; right: 15px; top: 10px; z-index: 100'
    }, [
      m('.row', [
        m('.col-6', [
          m('.form-group.form-row', [
            m('.col-12', this.createNewDropdownFilter({
              label: 'Точка прохода',
              func_mode: 'searchInput',
              optionsList: this.accessPointsList_,
              val_cell: 'uuid',
              title_cell: 'name',
              filterName: 'accessPointFilter',
              search_value: 'search_accessPoint_value_'
            })),
          ]),
          m('.form-group.form-row', [
            m('label.col-5.col-form-label', 'параметр 2'),
            m('.col-7', m('input.form-control')),
          ])
        ]),
        m('.col-6', [
          m('.form-group.form-row', [
            m('label.col-5.col-form-label', 'параметр 3'),
            m('.col-7', m('input.form-control')),
          ]),
          m('.form-group.form-row', [
            m('label.col-5.col-form-label', 'параметр 4'),
            m('.col-7', m('input.form-control')),
          ])
        ]),
      ])
    ])
  }

  createBigCard(employee_event = { employee: null, event: null, image_data: null }) {
    const cssClass_footerStatus = employee_event.event && employee_event.event.text_class ? `.${employee_event.event.text_class}` : '.card-footer-default'
    let photoText = ''
    if (this.accessPointFilter.length === 0) {
      photoText = 'Не выбрана точка прохода'
    } else {
      photoText = employee_event.employee && !employee_event.image_data ? 'Фото не загружено в систему' : 'Система успешно запущена'
    }

    // console.log(employee_event)

    return m('.card.card-security-big.shadow', {
      class: !employee_event.event ? 'card-security-empty' : ''
    }, [
      m('.card-top-plank.add-label-out',
        m('.label-out-bottom-right', [
          m('.angle'),
          m('span', employee_event.event ? DateTime.fromMillis(employee_event.event.timestamp).toFormat('HH:mm') : '__:__')
        ])),
      employee_event.image_data ? m('img.card-img-top', { src: employee_event.image_data }) : m('.img-block.noImg', m('div', photoText)),
      m('.card-body.card-body-secondary.row-persone.add-label-out', [
        m('.label-out-top-left.last-time', [
          m('.angle'),
          m('i.fas.fa-history.mr-1'),
          m('span', '__:__')
        ]),
        employee_event.employee ? m('p.persone-name.', m('strong', employee_event.employee.full_name)) : null
      ]),
      m('.card-body.trend-access', [
        m('.row.justify-content-center', employee_event.event ? [
          m('.col.text-right', m('i.fas.fa-draw-polygon'), employee_event.event ? employee_event.event.from : ''),
          m('.col-auto', '-->'),
          m('.col.text-left', m('i.fas.fa-draw-polygon'), employee_event.event ? employee_event.event.to : ''),
        ] : m('.col', m.trust('&nbsp;')))
      ]),
      m(`.card-footer.card-footer-status${cssClass_footerStatus}`, employee_event.event && employee_event.event.type ? employee_event.event.type : 'Ожидаем событие'),
    ])
  }

  createSmallCard(employee_event) {
    const cssClass_footerStatus = employee_event.event && employee_event.event.text_class ? `.${employee_event.event.text_class}` : '.card-footer-default'
    return m('.card.card-security-small.shadow.mb-2', [
      m('.card-top-plank.add-label-out',
        m('.label-out-bottom-right', [
          m('.angle'),
          m('span', DateTime.fromMillis(employee_event.event.timestamp).toFormat('HH:mm'))
        ])),
      m('.card-body.py-0', [
        m('.row', [
          m('.col-6', employee_event && employee_event.image_data ? m('.persone-photo', m('img.img-fluid', { src: employee_event.image_data })) : null,),
          m('.col-6.py-1',
            m('.row.mt-4', m('.col', employee_event.employee ? m('p.persone-name.mb-1', m('span', employee_event.employee.full_name)) : null)),
            m('.row', m('.col', 'Выход')))
        ]),
      ]),
      m(`.card-footer.card-footer-status${cssClass_footerStatus}`, m('.row.row-status.no-gutters', m('.col-6', employee_event.event.type))),
    ])
  }

  view() {
    return m('securityPost', [
      m('.row.justify-content-center', [
        m('.col-md-10.col-lg-5.col-xl-7', m('.title-post-security.shadow', { style: 'z-index: 101;' }, [
          m('.row.align-items-center', [
            m('.col-8.offset-2', [m('h6.mb-1', 'Точка прохода'), m('h5', this.accessPointFilter[0] ? this.accessPointFilter[0].title : 'не выбрана')]),
            m('.col-2.text-right',
              m('button.btn.btn-outline-secondary', {
                type: 'button',
                onclick: () => {
                  this.showSetttings_ = !this.showSetttings_
                }
              }, m('i.fas.fa-cog')))
          ]),
        ])),
        m('.w-100'),
        m('.col-md-10.col-lg-5.col-xl-7.mb-3.position-relative', this.showSetttings_ ? this.settingsBlock() : null),
        m('.w-100'),

        // Start col big card
        m('.col-md-10.col-lg-5.col-xl-4', this.createBigCard(this.employees_events_[0])),
        // End col big card
        // Start col small card
        m('.col-md-10.col-lg-5.col-xl-3', this.employees_events_.map((employee_event, i) => {
          if (i !== 0) {
            return this.createSmallCard(employee_event)
          }
          return null
        })),
        // End col small card
      ])
    ])
  }
}
