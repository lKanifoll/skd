import m from 'mithril'
import { DateTime } from 'luxon'
import Status from '../status'
import AccessEventModel from '../../models/access-event'
import NotificationEventModel from '../../models/notification-event'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import DropdownInputSearch from '../dropdown-input-search'
import listener from '../../services/sse-listener'
import StaffModel from '../../models/staff'
import StaffPropertyModel from '../../models/staff-property'
import ImageModel from '../../models/image'
import TextInput from '../common/controls/text-input'

const MAX_AUTO_UPDATE_EVENTS = 10

export default class SecurityPost {
  constructor() {
    this.eventsCtx_ = {
      [AccessEventModel.TYPE]: { events: [], Model: AccessEventModel, on_event: message => this.onAccessEvent(message) },
      [NotificationEventModel.TYPE]: { events: [], Model: NotificationEventModel, on_event: message => this.onAuditOrNotificationEvent(message, NotificationEventModel) },
    }
    this.onListenerError_ = err => { this.status_.error = `Ошибка при получении событий: ${err.message}` }
    this.onListenerConnect_ = () => { this.status_.success = 'Соединение установлено' }
    this.status_ = new Status()

    this.accessPointsList_ = []
    this.employees_events_ = []
    this.notificationEvents_ = []

    this.accessPointFilter_ = []
    this.search_accessPoint_value_ = ''
    this.propSelectAccessPoint = {}

    this.last_uuid_ = null
    this.last_employee_ = new StaffModel()
    this.employeePropsList_ = []
    this.employeePropsFilter_ = []

    this.showSetttings_ = false
    this.inputFromA_ = ''
    this.inputFromB_ = ''
    this.inputPosition_ = []
    this.inputDepartament_ = []
    this.inputAdditional_ = []

    this.erroreMessage_ = ''
    this.autoEmploeeEventsCount_ = 0

    this.pageSettings = {
      accessPoint: null,
      points: '',
      departament: '',
      fromA: '',
      fromB: '',
    }
  }

  oninit() {
    AccessPointsFactory.loadAll()
      .then(points => {
        this.accessPointsList_ = points
      })
      .then(() => {
        const point_uuid = sessionStorage.getItem('accessPoint')
        this.inputFromA_ = sessionStorage.getItem('fromA')
        this.inputFromB_ = sessionStorage.getItem('fromB')
        if (point_uuid) {
          this.accessPointsList_.forEach(point => {
            if (point.uuid === point_uuid) this.accessPointFilter_.push({ val: point.uuid, title: point.name })
          })
        }
        return StaffPropertyModel.loadAll()
      })
      .then((props) => {
        const propsFilter = props.filter(prop => prop.serverName_ !== 'surname' && prop.serverName_ !== 'name' && prop.serverName_ !== 'second_name')
        this.employeePropsList_ = propsFilter.map((prop) => ({ id: prop.serverName_, name: prop.display_name }))
        this.employeePropsFilter_ = this.employeePropsList_.slice()
      })
      .then(() => {
        const position = sessionStorage.getItem('position')
        this.inputPosition_ = this.employeePropsList_.filter(prop => prop.id === position).map(prop => ({ val: prop.id, title: prop.name }))
        const departament = sessionStorage.getItem('departament')
        this.inputDepartament_ = this.employeePropsList_.filter(prop => prop.id === departament).map(prop => ({ val: prop.id, title: prop.name }))
      })
      .then(() => {
        this.onStart()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/security_post' }); return }
        this.status_.error = `Ошибка во время загрузки точек доступа: ${err.message}`
      })
  }

  oncreate() {
    const element = document.getElementById('securitypost_status_container')
    if (element) { m.mount(element, this.status_) }
  }

  onupdate() {
    if (this.accessPointFilter_[0] && this.pageSettings.accessPoint !== this.accessPointFilter_[0]) {
      this.pageSettings.accessPoint = this.accessPointFilter_[0]
      sessionStorage.setItem('accessPoint', this.pageSettings.accessPoint.val)
      this.propSelectAccessPoint = this.accessPointsList_.find(point => point.uuid === this.pageSettings.accessPoint.val)
      m.redraw()
    }
    if (this.pageSettings.fromA !== this.inputFromA_) {
      this.pageSettings.fromA = this.inputFromA_
      sessionStorage.setItem('fromA', this.pageSettings.fromA)
    }
    if (this.pageSettings.fromB !== this.inputFromB_) {
      this.pageSettings.fromB = this.inputFromB_
      sessionStorage.setItem('fromB', this.pageSettings.fromB)
    }

    if (this.inputPosition_.length > 0 && this.pageSettings.position !== this.inputPosition_[0].val) {
      this.pageSettings.position = this.inputPosition_[0].val
      sessionStorage.setItem('position', this.pageSettings.position)
      this.updatePropsList()
      m.redraw()
    }
    if (this.inputDepartament_.length > 0 && this.pageSettings.departament !== this.inputDepartament_[0].val) {
      this.pageSettings.departament = this.inputDepartament_[0].val
      sessionStorage.setItem('departament', this.pageSettings.departament)
      this.updatePropsList()
      m.redraw()
    }
  }

  onremove() {
    Object.keys(this.eventsCtx_).forEach(key => {
      listener.unsubscribe(key, this.eventsCtx_[key].on_event)
    })

    listener.unsubscribe('error', this.onListenerError_)
    listener.unsubscribe('connect', this.onListenerConnect_)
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

  updatePropsList() {
    this.employeePropsFilter_ = this.employeePropsList_.slice()
    if (this.inputPosition_.length > 0) {
      const i = this.employeePropsFilter_.findIndex(prop => prop.id === this.inputPosition_[0].val)
      if (i > -1) this.employeePropsFilter_.splice(i, 1)
    }
    if (this.inputDepartament_.length > 0) {
      const i = this.employeePropsList_.findIndex(prop => prop.id === this.inputDepartament_[0].val)
      if (i > -1) this.employeePropsFilter_.splice(i, 1)
    }
  }

  setupStaffProperties() {
    this.props_.forEach(prop => {
      if (prop.type === 'directory_entry') {
        const dir = this.dirs_.find(item => item.name === prop.value_directory)
        if (dir && dir.values.length) {
          if (prop.required) {
            if (!this.employee_.getProperty(prop.name)) {
              this.employee_.setProperty(prop.name, '')
            }
          } else if (!dir.values.find(value => value === '')) {
            dir.values.unshift('')
          }
        }
      }
    })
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

  checkSelectedAccesPoints(point_uuid) {
    return this.accessPointFilter_.findIndex(point => point.val === point_uuid) !== -1
  }

  onAccessEvent(message) {
    let event
    try {
      event = new AccessEventModel(JSON.parse(message))
    } catch (err) {
      if (err.status === 401) { m.route.set('/login', { redirect: '/security_post' }); return }
      this.status_.error = `Ошибка при обработке события: ${err.message}`
      return
    }
    if (this.checkSelectedAccesPoints(event.access_point_uuid)) {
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
        this.last_uuid_ = event.user_uuid
        const emp = this.crossEmployeeEvent(event.user_uuid)
        emp.event = event
        this.employees_events_.unshift(emp)
      } else {
        ++this.autoEmploeeEventsCount_
      }
    }
    m.redraw()
  }

  onAuditOrNotificationEvent(message, Model) {
    let event
    try {
      event = new Model(JSON.parse(message))
    } catch (err) {
      if (err.status === 401) { m.route.set('/login', { redirect: '/security_post' }); return }
      this.status_.error = `Ошибка при обработке события: ${err.message}`
      return
    }

    if (this.notificationEvents_.length > MAX_AUTO_UPDATE_EVENTS) { this.notificationEvents_.pop() }
    this.notificationEvents_.unshift(event)

    m.redraw()
  }

  settingsBlock() {
    return m('.border.rounded.bg-white.px-3.pt-3.shadow', {
      style: 'position: absolute; left: 15px; right: 15px; top: 10px; z-index: 100'
    }, [
      m('.row', [
        m('.col-12', [
          m('.form-group.form-row', [
            m('.col-12', this.createNewDropdownFilter({
              label: 'Точка прохода',
              func_mode: 'searchInput',
              optionsList: this.accessPointsList_,
              val_cell: 'uuid',
              title_cell: 'name',
              filterName: 'accessPointFilter_',
              search_value: 'search_accessPoint_value_'
            })),
          ]),
        ]),
        m('.col', [
          m('.form-group.form-row', [
            m('.col-12', this.createNewDropdownFilter({
              label: 'Должность',
              func_mode: 'searchInput',
              optionsList: this.employeePropsFilter_,
              val_cell: 'id',
              title_cell: 'name',
              filterName: 'inputPosition_',
              search_value: 'search_accessPoint_value_'
            })),
          ]),
          m('.form-group.form-row', [
            m('.col-12', this.createNewDropdownFilter({
              label: 'Отдел',
              func_mode: 'searchInput',
              optionsList: this.employeePropsFilter_,
              val_cell: 'id',
              title_cell: 'name',
              filterName: 'inputDepartament_',
              search_value: 'search_accessPoint_value_'
            })),
          ])
        ]),
        this.propSelectAccessPoint.type !== 'single' ? m('.col-6', [
          m('.form-group.form-row', [
            m('.col-12', m(TextInput, {
              name: 'Движение из А в В',
              model: this,
              model_prop: 'inputFromA_',
              required: false,
            })),
          ]),
          m('.form-group.form-row', [
            m('.col-12', m(TextInput, {
              name: 'Движение из В в А',
              model: this,
              model_prop: 'inputFromB_',
              required: false,
            })),
          ]),
        ]) : null,
      ]),
      m('.form-group.form-row', [
        m('.col-12', this.createNewDropdownFilter({
          label: 'Дополнительные поля',
          func_mode: 'searchInput, multiselect',
          optionsList: this.employeePropsFilter_,
          val_cell: 'id',
          title_cell: 'name',
          filterName: 'inputAdditional_',
          search_value: 'search_accessPoint_value_'
        }))
      ])
    ])
  }

  rowPositionAndDepartament(employee_data) {
    const result_row = []
    if (this.inputPosition_.length > 0) result_row.push(employee_data[this.inputPosition_[0].val])
    if (this.inputDepartament_.length > 0) result_row.push(employee_data[this.inputDepartament_[0].val])
    if (result_row.length === 0) return null
    return m('.row', m('.col.text-center', m('span', result_row.join(' - '))))
  }

  titleTrend(side_from, side_to) {
    if (this.pageSettings.fromA && this.propSelectAccessPoint.side_a_terra === side_from) {
      return m('.col.text-center', this.pageSettings.fromA)
    }
    if (this.pageSettings.fromB && this.propSelectAccessPoint.side_b_terra === side_from) {
      return m('.col.text-center', this.pageSettings.fromB)
    }
    if (side_from && this.propSelectAccessPoint.type === 'single') {
      return m('.col.text-center', `Из ${side_from}`)
    }
    return [
      m('.col.text-right', m('i.fas.fa-draw-polygon'), side_from || ''),
      m('.col-auto', '-->'),
      m('.col.text-left', m('i.fas.fa-draw-polygon'), side_to || ''),
    ]
  }

  shortTitleTrend(side_from) {
    if (this.pageSettings.fromA && this.propSelectAccessPoint.side_a_terra === side_from) {
      return m('.col', this.pageSettings.fromA)
    }
    if (this.pageSettings.fromB && this.propSelectAccessPoint.side_b_terra === side_from) {
      return m('.col', this.pageSettings.fromB)
    }
    return [
      m('.col', `Из ${side_from}`),
    ]
  }

  createBigCard(employee_event = { employee: null, event: null, image_data: null }) {
    const cssClass_footerStatus = employee_event.event && employee_event.event.text_class ? `.${employee_event.event.text_class}` : '.card-footer-default'
    let photoText = ''
    if (this.accessPointFilter_.length === 0) {
      photoText = 'Не выбрана точка прохода'
    } else {
      photoText = employee_event.employee && !employee_event.image_data ? 'Фото не загружено в систему' : 'Система успешно запущена'
    }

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
          m('span', m.trust('&nbsp;'))
        ]),
        employee_event.employee ? m('p.persone-name', m('strong', employee_event.employee.full_name)) : null,
        employee_event.employee ? this.rowPositionAndDepartament(employee_event.employee.data_) : null,
      ]),
      m('.card-body.trend-access', [
        m('.row.align-items-center', m('.col', [
          m('.row.justify-content-center', employee_event.event ? this.titleTrend(employee_event.event.from || employee_event.event.terra, employee_event.event.to || null) : m('.col', m.trust('&nbsp;'))),
          (employee_event.event && this.inputAdditional_.length > 0) ? this.inputAdditional_.map(data => m('.row.justify-content-center', m('.col-auto.py-1', `${data.title}: ${employee_event.employee.data_[data.val]}`))) : null
        ])),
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
            m('.row.persone-container', m('.col', employee_event.employee ? m('p.persone-name.mb-1', m('span', employee_event.employee.full_name)) : null)),
            m('.row', this.shortTitleTrend(employee_event.event.from)))
        ]),
      ]),
      m(`.card-footer.card-footer-status${cssClass_footerStatus}`, m('.row.row-status.no-gutters', m('.col-6', employee_event.event.type))),
    ])
  }

  view() {
    return m('securityPost.d-block.min-vh-100', [
      m('#securitypost_status_container'),
      m('.row.justify-content-center', [
        m('.col-md-12.col-xl-7', { style: 'position: sticky; top: 5px; z-index: 100' }, m('.title-post-security.shadow', { style: 'z-index: 101;' }, [
          m('.row.align-items-center', [
            m('.col-8.offset-2', [m('h6.mb-1', 'Точка прохода'), m('h5', this.accessPointFilter_[0] ? this.accessPointFilter_[0].title : 'не выбрана')]),
            m('.col-2.text-right',
              m('button.btn.btn-outline-secondary', {
                type: 'button',
                onclick: () => {
                  this.showSetttings_ = !this.showSetttings_
                  m.redraw()
                }
              }, m('i.fas.fa-cog')))
          ]),
        ])),
        m('.w-100'),
        m('.col-md-12.col-xl-7.mb-3.position-sticky', { style: 'top: 65px; z-index: 110' }, this.showSetttings_ ? this.settingsBlock() : null),
        m('.w-100'),

        // Start col big card
        m('.col-md-7.col-xl-4', this.createBigCard(this.employees_events_[0])),
        // End col big card
        // Start col small card
        m('.col-md-5.col-xl-3', this.employees_events_.map((employee_event, i) => {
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
