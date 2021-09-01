import m from 'mithril'
import { DateTime } from 'luxon'
import AccessEventModel from '../../models/access-event'
import BasicComponent from '../common/basic-component'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
// import AbstractAccessPoint from '../access-point/abstract-access-point'
import DropdownInputSearch from '../dropdown-input-search'
import listener from '../../services/sse-listener'
import StaffModel from '../../models/staff'
import StaffPropertyModel from '../../models/staff-property'
import ImageModel from '../../models/image'
import TextInput from '../common/controls/text-input'
import NoPhotoImage from '../../../images/no-photo.jpg'

const MAX_AUTO_UPDATE_EVENTS = 10

export default class SecurityPost extends BasicComponent {
  constructor() {
    super()
    this.componentPath_ = '/security_post'

    this.eventsCtx_ = {
      [AccessEventModel.TYPE]: { events: [], Model: AccessEventModel, on_event: message => this.onAccessEvent(message) },
    }
    this.onListenerError_ = err => { this.status_.error = `Ошибка при получении событий: ${err.message}` }
    this.onListenerConnect_ = () => { this.status_.success = 'Соединение установлено'; this.status_.autoClear() }

    this.accessPointsList_ = []
    this.employees_events_ = []
    this.notificationEvents_ = []
    this.eventBigCard_ = null

    this.accessPointFilter_ = []
    this.search_accessPoint_value_ = ''
    this.propSelectAccessPoint_ = []
    this.modelPointsSelected = []

    this.last_passes_ = []
    this.last_uuid_ = null
    this.employeePropsList_ = []
    this.employeePropsFilter_ = []
    this.last_time_access_ = []

    this.showSetttings_ = false
    this.inputFromA_ = ''
    this.inputFromB_ = ''
    this.inputAdditional_ = []
    this.countInputAdditional_ = 0
    this.countAccessPointFilter_ = 0

    this.pageSettings = {
      accessPoint: null,
      points: '',
      departament: '',
      fromA: '',
      fromB: '',
    }

    this.start_post_ = false
    this.observe_ = false
    this.toggle_start_post_ = false
    this.phantomCard = null
    this.animationTimeout = null
    this.last_event_user_uuid_ = null
  }

  oninit() {
    AccessPointsFactory.loadAll()
      .then(points => {
        this.accessPointsList_ = points
      })
      .then(() => {
        const point_uuid = localStorage.getItem('accessPoint')
        this.inputFromA_ = localStorage.getItem('fromA') || ''
        this.inputFromB_ = localStorage.getItem('fromB') || ''

        // const selectedAccesPoints = JSON.parse(localStorage.getItem('accessPoint')) || []
        this.inputAdditional_ = JSON.parse(localStorage.getItem('inputAdditional')) || []

        if (point_uuid) {
          this.propSelectAccessPoint_ = this.accessPointsList_.filter(point => point_uuid.includes(point.uuid))
          this.accessPointsList_.forEach(point => {
            if (point_uuid.includes(point.uuid)) this.accessPointFilter_.push({ val: point.uuid, title: point.name })
          })
        }
        console.log(this.propSelectAccessPoint_)

        return StaffPropertyModel.loadAll()
      })
      .then((props) => {
        const propsFilter = props.filter(prop => prop.serverName_ !== 'surname' && prop.serverName_ !== 'name' && prop.serverName_ !== 'second_name')
        this.employeePropsList_ = propsFilter.map((prop) => ({ id: prop.serverName_, name: prop.display_name }))
        this.employeePropsFilter_ = this.employeePropsList_.slice()
      })
      .then(() => {
        this.onStart()
      })
      .catch(err => {
        this.onError(err, 'Ошибка при обработке события')
      })
  }

  oncreate() {
    super.oncreate()
  }

  onupdate() {
    if (this.countAccessPointFilter_ !== this.accessPointFilter_.length) {
      this.pageSettings.accessPoint = []
      this.countAccessPointFilter_ = this.accessPointFilter_.length

      const selectedAccesPoints = this.accessPointFilter_.map(point => {
        this.pageSettings.accessPoint.push(point)
        return point.val
      })

      localStorage.setItem('accessPoint', JSON.stringify(selectedAccesPoints))
      this.propSelectAccessPoint_ = this.accessPointsList_.filter(point => selectedAccesPoints.includes(point.uuid))
      m.redraw()
    }

    // if (this.accessPointFilter_[0] && this.pageSettings.accessPoint !== this.accessPointFilter_[0]) {
    //   this.pageSettings.accessPoint = this.accessPointFilter_[0]
    //   localStorage.setItem('accessPoint', this.pageSettings.accessPoint.val)
    //   this.propSelectAccessPoint_ = this.accessPointsList_.find(point => point.uuid === this.pageSettings.accessPoint.val)
    //   m.redraw()
    // }
    if (this.pageSettings.fromA !== this.inputFromA_) {
      this.pageSettings.fromA = this.inputFromA_
      localStorage.setItem('fromA', this.pageSettings.fromA)
    }
    if (this.pageSettings.fromB !== this.inputFromB_) {
      this.pageSettings.fromB = this.inputFromB_
      localStorage.setItem('fromB', this.pageSettings.fromB)
    }

    if (this.countInputAdditional_ !== this.inputAdditional_.length) {
      this.countInputAdditional_ = this.inputAdditional_.length
      localStorage.setItem('inputAdditional', JSON.stringify(this.inputAdditional_))
    }

    if (this.employees_events_.length > 1 && this.last_event_user_uuid_ !== this.employees_events_[0].event.user_uuid && this.start_post_) {
      if (this.observe_) {
        this.oninitEventAccesPoint()
        this.last_event_user_uuid_ = this.employees_events_[0].event.user_uuid
      } else {
        this.observe_ = true
      }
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
    const ts_to = new Date(DateTime.local().endOf('day').toMillis())
    try {
      const ctx = this.eventsCtx_[AccessEventModel.TYPE]
      ctx.Model.page_size = 10
      let first_find = true
      // let res = await ctx.Model.find(ts)
      let res, cursor

      while (this.employees_events_.length < 9 && (first_find || cursor)) {
        first_find = false
        res = await ctx.Model.find(ts, ts_to, cursor)
        cursor = res.cursor
        for (const event of res.events) {
          this.unshiftEmployeeEvents(event)
          if (this.employees_events_.length === 9) {
            break
          }
        }
      }
      for (const eventList in this.employees_events_) {
        this.employees_events_[eventList].reverse()
      }
      // this.last_event_user_uuid_ = this.employees_events_.length ? this.employees_events_[0].event.user_uuid : null

      listener.subscribe(AccessEventModel.TYPE, this.eventsCtx_[AccessEventModel.TYPE].on_event)
      listener.subscribe('error', this.onListenerError_)
      listener.subscribe('connect', this.onListenerConnect_)
      this.start_post_ = true
    } catch (err) {
      this.onError(err, 'Ошибка при обработке события')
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

  async passesPersoneDay(pointSuccess) {
    const ts_from = new Date(DateTime.local().startOf('day').toMillis())
    const ts_to = new Date(DateTime.local().endOf('day').toMillis())
    try {
      const last_passes = []
      const ctx = this.eventsCtx_[AccessEventModel.TYPE]

      let cursor

      while (cursor !== '') {
        const res = await ctx.Model.find(ts_from, ts_to, cursor)
        cursor = res.cursor
        for (const event of res.events) {
          if (this.last_uuid_ === event.user_uuid && pointSuccess === event.access_point_uuid) {
            last_passes.push(event.timestamp)
          }
        }
      }

      last_passes.shift()
      this.last_passes_ = last_passes
    } catch (err) {
      this.onError(err, 'Ошибка при обработке события')
    }
  }

  crossEmployeeEvent(user_uuid) {
    const employee_event = {}

    if (user_uuid) {
      StaffModel.load(user_uuid)
        .then(employee => {
          employee_event.employee = employee
        }).catch(err => {
          this.onError(err)
        })
      ImageModel.load(this.last_uuid_)
        .then(image => {
          employee_event.image_data = image.image_data
        }).catch(() => {
          employee_event.image_data = NoPhotoImage
        })
    }

    return employee_event
  }

  checkSelectedAccesPoints(point_uuid) {
    return this.accessPointFilter_.findIndex(point => point.val === point_uuid) !== -1
  }

  unshiftEmployeeEvents(event) {
    if (this.checkSelectedAccesPoints(event.access_point_uuid)) {
      if (!this.employees_events_[event.access_point_uuid]) this.employees_events_[event.access_point_uuid] = []

      const eventsOfPoint = this.employees_events_[event.access_point_uuid]
      if (eventsOfPoint.length > MAX_AUTO_UPDATE_EVENTS) { eventsOfPoint.pop() }

      this.last_uuid_ = event.user_uuid
      const emp = this.crossEmployeeEvent(event.user_uuid)
      let empEventItem = null
      emp.event = event

      if (this.start_post_) {
        if (!this.eventBigCard_ || this.eventBigCard_.event.uuid !== event.uuid) {
          empEventItem = this.eventBigCard_
          this.eventBigCard_ = emp
          this.passesPersoneDay(event.access_point_uuid)
        } else {
          this.eventBigCard_.event = event
        }
      } else {
        empEventItem = emp
        this.eventBigCard_ = null
      }

      if (empEventItem) eventsOfPoint.unshift(empEventItem)
    }
  }

  onAccessEvent(message) {
    let event
    try {
      event = new AccessEventModel(JSON.parse(message))
    } catch (err) {
      this.onError(err, 'Ошибка при обработке события')
      return
    }
    this.unshiftEmployeeEvents(event)
    m.redraw()
  }

  oninitEventAccesPoint() {
    if (this.observe_) {
      if (this.phantomCard !== null) {
        this.phantomCard = null
        clearTimeout(this.animationTimeout)
        m.redraw()
      }
      this.phantomCard = m('#phantom.card.shadow.card-phantom')
      document.querySelector('#smallSlot').classList.add('invisible')
      setTimeout(() => this.onstartEventAccesPoint(), 10)
    } else {
      this.observe_ = false
    }
    m.redraw()
  }

  onstartEventAccesPoint() {
    const smallSlot = document.querySelector('#smallSlot')
    const phantomCard = document.querySelector('#phantom')
    if (phantomCard) phantomCard.classList.add('card-phantom-toright')
    setTimeout(() => {
      if (smallSlot) smallSlot.classList.remove('invisible')
      if (phantomCard) phantomCard.classList.add('opacity-0')
    }, 200)
    this.animationTimeout = setTimeout(() => this.onendtEventAccesPoint(), 400)
  }

  onendtEventAccesPoint() {
    this.phantomCard = null
    m.redraw()
  }

  changeSateAP(state) {
    this.propSelectAccessPoint_.state = state
    this.propSelectAccessPoint_.save()
  }

  settingsBlock() {
    return m('.border.rounded.bg-white.px-3.pt-3.shadow', {
      style: 'position: absolute; top: 10px; z-index: 100'
    }, [
      m('.row', [
        m('.col-12', [
          m('.form-group.form-row', [
            m('.col-12', this.createNewDropdownFilter({
              label: 'Точка прохода',
              func_mode: 'searchInput, multiselect',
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
            m('.col-12', m(TextInput, {
              name: 'Движение из А в В',
              model: this,
              model_prop: 'inputFromA_',
              required: false,
            })),
          ]),
        ]),
        this.propSelectAccessPoint_.type !== 'single' ? m('.col-6', [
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

  titleTrend(side_from, side_to) {
    if (this.pageSettings.fromA && this.propSelectAccessPoint_.side_a_terra === side_from) {
      return m('.col.text-center', this.pageSettings.fromA)
    }
    if (this.pageSettings.fromB && this.propSelectAccessPoint_.side_b_terra === side_from) {
      return m('.col.text-center', this.pageSettings.fromB)
    }
    if (side_from && this.propSelectAccessPoint_.type === 'single') {
      return m('.col.text-center', `Из ${side_from}`)
    }
    return [
      m('.col.text-right', m('i.fas.fa-draw-polygon'), side_from || ''),
      m('.col-auto.align-self-center', m('.fas.fa-arrow-right')),
      m('.col', m('i.fas.fa-draw-polygon'), side_to || ''),
    ]
  }

  shortTitleTrend(side_from) {
    let string_side_from = `Из ${side_from}`
    let fontSize = 1
    if (this.pageSettings.fromA && this.propSelectAccessPoint_.side_a_terra === side_from) {
      string_side_from = this.pageSettings.fromA
    }
    if (this.pageSettings.fromB && this.propSelectAccessPoint_.side_b_terra === side_from) {
      string_side_from = this.pageSettings.fromB
    }
    if (string_side_from.length > 20) fontSize = 0.8
    if (string_side_from.length > 25) {
      fontSize = 0.75
      string_side_from = `${string_side_from.slice(0, 25)}...`
    }

    return [
      m('.col', { style: `font-size: ${fontSize}rem` }, string_side_from),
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
          this.last_passes_.length && this.start_post_ ? m('.dropdown',
            m('.dropdown-toggle', {
              onclick: event => {
                for (const path of event.composedPath()) {
                  if (path.classList && path.classList.contains('dropdown')) {
                    for (const child of path.children) {
                      if (child.classList && child.classList.contains('dropdown-menu')) {
                        child.classList.toggle('show')
                        return
                      }
                    }
                  }
                }
              }
            }, m('i.fas.fa-history.mr-1'), 'Проходы за сегодня'),
            m('.dropdown-menu.overflow-auto', { style: 'max-height: 15rem' }, this.last_passes_.map(timestamp => m('.dropdown-item', DateTime.fromMillis(timestamp).toFormat('HH:mm'))))) : m('span', m.trust('&nbsp;')),
        ]),
        employee_event.employee ? m('p.persone-name', m('strong', employee_event.employee.full_name)) : null,
        (employee_event.employee && this.inputAdditional_.length > 0) ? this.inputAdditional_.map(data => m('.row.justify-content-center.pt-1', [
          m('.col-4.text-right', `${data.title}:`),
          m('.col', employee_event.employee.data_[data.val])
        ])) : null,
      ]),
      m('.card-body.trend-access', [
        m('.row.align-items-center', m('.col', [
          m('.row', employee_event.event ? this.titleTrend(employee_event.event.from || employee_event.event.terra, employee_event.event.to || null) : m('.col', m.trust('&nbsp;'))),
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
          m('.col-6', employee_event && employee_event.image_data ? m('.persone-photo', m('img.img-fluid', { src: employee_event.image_data })) : m('.persone-photo.no-photo')),
          m('.col-6.py-1',
            m('.row.persone-container', m('.col', employee_event.employee ? m('p.persone-name.mb-1', m('span', employee_event.employee.full_name)) : null)),
            m('.row', this.shortTitleTrend(employee_event.event.from)))
        ]),
      ]),
      m(`.card-footer.card-footer-status${cssClass_footerStatus}`, m('.row.row-status.no-gutters', m('.col-6', employee_event.event.type))),
    ])
  }

  componentView() {
    return m('securityPost.d-block.min-vh-100', [
      m('.row.justify-content-center', [
        m('.col-md-7.col-xl-4', { id: this.start_post_ ? 'bigSlot' : '' }, [
          m('.div', { style: 'position: sticky; top: 5px; z-index: 100' }, m('.title-post-security.shadow', {
            style: 'z-index: 101;',
            class: this.accessPointFilter_.length < 1 ? 'title-post-danger' : ''
          }, [
            m('.row.align-items-center', [
              m('.col-8.offset-2', [
                m('.row.align-items-center.justify-content-center', [
                  this.accessPointFilter_.length < 1 ? m('.col', m('.fas.fa-exclamation-triangle.h1.mb-0')) : null,
                  m('.col-auto', [
                    m('h6.mb-1', this.accessPointFilter_.length === 0 ? 'Точка прохода' : null),
                    m('h5.mb-0', this.accessPointFilter_.length === 0 ? 'не выбрана' : null)
                  ]),
                  this.accessPointFilter_.length < 1 ? m('.col', m('.fas.fa-exclamation-triangle.h1.mb-0')) : null,
                ])
              ]),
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
          m('.w-100.mb-3.position-sticky', { style: 'top: 65px; z-index: 110' }, this.showSetttings_ ? this.settingsBlock() : null),
          m('.w-100'),
          // Start col big card
          this.eventBigCard_ ? [
            this.phantomCard,
            this.createBigCard(this.eventBigCard_)
          ] : this.createBigCard()
          // End col big card
        ]),

        // NEW Start col small card
        this.propSelectAccessPoint_.map((point, i) => m(`${this.propSelectAccessPoint_.length > 2 ? '.col-md-2' : '.col-md-3'}`, {
          style: (i + 1) % 2 === 0 ? `order: ${(i + 1) / -2}` : ''
        }, m('div', { style: 'position: sticky; top: 5px; z-index: 100' }, m('.title-post-security.shadow', {
          class: `${point.state === 'BLOCKED' ? 'text-danger border-danger' : ''}${point.state === 'UNBLOCKED' ? 'text-success border-success' : ''}`
        }, m('h5.mb-0.py-2', [
          point.name,
          point.state === 'BLOCKED' ? m('i.fas fa-lock.ml-2') : '',
          point.state === 'UNBLOCKED' ? m('i.fas fa-lock-open.ml-2') : ''
        ]))),
        m('.row', [
          m('.w-100'),
          m('.w-100.mb-3'),
          m('.col-12', this.employees_events_[point.uuid] ? this.employees_events_[point.uuid].map(employee_event => this.createSmallCard(employee_event)) : null)
        ]),
        m('.row', {
          style: 'position: sticky; top: calc(100vh - 58px); bottom: 0; background: #fff; padding-top: 5px; padding-bottom: 15px; z-index: 10;'
        }, [
          point.state === 'NORMAL'
            ? [
              m('.col-6', m('button.btn.btn-block.btn-outline-danger', {
                onclick: () => {
                  point.state = 'BLOCKED'
                  point.save()
                  // this.changeSateAP('BLOCKED')
                }
              }, 'Заблокировать')),
              m('.col-6', m('button.btn.btn-block.btn-outline-success', {
                onclick: () => {
                  point.state = 'UNBLOCKED'
                  point.save()
                  // this.changeSateAP('UNBLOCKED')
                }
              }, 'Разблокировать'))
            ] : m('.col-12', m('button.btn.btn-block.btn-outline-secondary', {
              onclick: () => {
                point.state = 'NORMAL'
                point.save()
                // this.changeSateAP('NORMAL')
              }
            }, 'Дежурный')),
        ]))),
        // NEW End col small card

        // Start col small card
        // m('.col-md-5.col-xl-3', this.employees_events_.map((employee_event, i) => {
        //   if (i !== 0 || !this.start_post_) {
        //     if (i === 1 && this.start_post_) {
        //       return m('#smallSlot', this.createSmallCard(employee_event))
        //     }
        //     return this.createSmallCard(employee_event)
        //   }
        //   return null
        // }),
        // m('.row', {
        //   style: 'position: sticky; top: calc(100vh - 58px); bottom: 0; background: #fff; padding-top: 5px; padding-bottom: 15px; z-index: 10;'
        // }, [
        //   this.propSelectAccessPoint_.state === 'NORMAL'
        //     ? [
        //       m('.col-6', m('button.btn.btn-block.btn-outline-danger', {
        //         onclick: () => {
        //           this.changeSateAP('BLOCKED')
        //         }
        //       }, 'Заблокировать')),
        //       m('.col-6', m('button.btn.btn-block.btn-outline-success', {
        //         onclick: () => {
        //           this.changeSateAP('UNBLOCKED')
        //         }
        //       }, 'Разблокировать'))
        //     ] : m('.col-12', m('button.btn.btn-block.btn-outline-secondary', {
        //       onclick: () => {
        //         this.changeSateAP('NORMAL')
        //       }
        //     }, 'Дежурный')),
        // ])),
        // End col small card
      ])
    ])
  }
}
