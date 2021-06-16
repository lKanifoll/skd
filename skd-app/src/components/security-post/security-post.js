import m from 'mithril'
import { DateTime } from 'luxon'
import AuditEventModel from '../../models/audit-event'
import AccessEventModel from '../../models/access-event'
import NotificationEventModel from '../../models/notification-event'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import listener from '../../services/sse-listener'
import StaffModel from '../../models/staff'
import ImageModel from '../../models/image'

const MAX_AUTO_UPDATE_EVENTS = 300

export default class SecurityPost {
  constructor() {
    this.eventsCtx_ = {
      [AccessEventModel.TYPE]: { events: [], Model: AccessEventModel, on_event: message => this.onAccessEvent(message) },
      [AuditEventModel.TYPE]: { events: [], Model: AuditEventModel, on_event: message => this.onAuditOrNotificationEvent(message, AuditEventModel) },
      [NotificationEventModel.TYPE]: { events: [], Model: NotificationEventModel, on_event: message => this.onAuditOrNotificationEvent(message, NotificationEventModel) },
    }
    this.accessPointsList_ = []
    this.events_ = []

    this.searchCount_ = 0
    this.autoEventsCount_ = 0

    this.demo_persone_ = null
    this.demo_image_ = null

    this.showSetttings_ = false
  }

  oninit() {
    AccessPointsFactory.loadAll().then(points => {
      this.accessPointsList_ = points
    }).then(() => {
      this.onStart()
    })
  }

  oncreate() {
    StaffModel.load('8d893c90-71db-11eb-98d1-cf040e72b230')
      .then(employee => {
        this.demo_persone_ = employee
        return ImageModel.load(this.demo_persone_.uuid)
      })
      .then(image => {
        this.demo_image_ = image
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        if (err.status !== 404) { this.status_.error = `Ошибка при загрузке фото: ${err.message}` }
        this.createImage()
      })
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

  onAccessEvent(message) {
    let event
    try {
      event = new AccessEventModel(JSON.parse(message))
    } catch (err) {
      this.status_.error = `Ошибка при обработке события: ${err.message}`
      return
    }

    if (this.events_.length > MAX_AUTO_UPDATE_EVENTS) { this.events_.pop() }

    // Glue events if needed
    if (!this.events_.find((item, idx) => {
      if (item.uuid === event.uuid) { this.events_[idx] = event; return true }
      return false
    })) {
      this.events_.unshift(event)
      if (this.selectedRow_ === null) { this.selectedRow_ = 0 } else if (this.selectedRow_ !== 0) { this.selectedRow_ += 1 }
    } else {
      ++this.autoEventsCount_
    }

    this.searchCount_ = this.events_.length

    console.log(this.events_)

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

    if (this.selectedRow_ === null) { this.selectedRow_ = 0 } else if (this.selectedRow_ !== 0) { this.selectedRow_ += 1 }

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
            m('label.col-5.col-form-label', 'параметр 1'),
            m('.col-7', m('input.form-control')),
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

  view() {
    return m('securityPost', [
      m('.row.justify-content-center', [
        m('.col-md-10.col-lg-5.col-xl-7', m('.title-post-security.shadow', { style: 'z-index: 101;' }, [
          m('.row.align-items-center', [
            m('.col-8.offset-2', [m('h6.mb-1', `Точка прохода (${this.searchCount_})`), m('h5', 'ТП "Точка двусторонняя - один"')]),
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
        m('.col-md-10.col-lg-5.col-xl-4', [
          m('.card.card-security-big.shadow', [
            m('.card-top-plank.add-label-out',
              m('.label-out-bottom-right', [
                m('.angle'),
                m('span', '18:13')
              ])),
            this.demo_image_ ? m('img.card-img-top', { src: this.demo_image_.image_data }) : null,
            m('.card-body.card-body-secondary.row-persone.add-label-out', [
              m('.label-out-top-left.last-time', [
                m('.angle'),
                m('i.fas.fa-history.mr-1'),
                m('span', '18:13')
              ]),
              this.demo_persone_ ? m('p.persone-name.', m('strong', this.demo_persone_.full_name)) : null
            ]),
            m('.card-body.trend-access', [
              m('.row.justify-content-center', [
                m('.col.text-right', m('i.fas.fa-draw-polygon'), 'Рабочая'),
                m('.col-auto', '-->'),
                m('.col.text-left', m('i.fas.fa-draw-polygon'), 'Коридор'),
              ])
            ]),
            m('.card-footer.card-footer-success.card-footer-status', 'Совершён проход по профилю доступа'),
          ])
        ]),
        // End col big card
        m('.col-md-10.col-lg-5.col-xl-3', [
          m('.card.card-security-small.shadow.mb-2', [
            m('.card-top-plank.add-label-out',
              m('.label-out-bottom-right', [
                m('.angle'),
                m('span', '18:13')
              ])),
            m('.card-body.py-0', [
              m('.row', [
                m('.col-6', this.demo_image_ ? m('.persone-photo', m('img.img-fluid', { src: this.demo_image_.image_data })) : null,),
                m('.col-6.py-1',
                  m('.row.mt-4', m('.col', this.demo_persone_ ? m('p.persone-name.mb-1', m('span', this.demo_persone_.full_name)) : null)),
                  m('.row', m('.col', 'Выход')))
              ]),
            ]),
            m('.card-footer.card-footer-success.card-footer-status', m('.row.row-status.no-gutters', m('.col-6', 'Совершён проход по профилю доступа'))),
          ]),
          m('.card.card-security-small.shadow.mb-2', [
            m('.card-top-plank.add-label-out',
              m('.label-out-bottom-right', [
                m('.angle'),
                m('span', '18:13')
              ])),
            m('.card-body.py-0', [
              m('.row', [
                m('.col-6', this.demo_image_ ? m('.persone-photo', m('img.img-fluid', { src: this.demo_image_.image_data })) : null,),
                m('.col-6.py-1',
                  m('.row.mt-4', m('.col', this.demo_persone_ ? m('p.persone-name.mb-1', m('span', this.demo_persone_.full_name)) : null)),
                  m('.row', m('.col', 'Выход')))
              ]),
            ]),
            m('.card-footer.card-footer-success.card-footer-status', m('.row.row-status.no-gutters', m('.col-6', 'Совершён проход по профилю доступа'))),
          ]),
          m('.card.card-security-small.shadow.mb-2', [
            m('.card-top-plank.add-label-out',
              m('.label-out-bottom-right', [
                m('.angle'),
                m('span', '18:13')
              ])),
            m('.card-body.py-0', [
              m('.row', [
                m('.col-6', this.demo_image_ ? m('.persone-photo', m('img.img-fluid', { src: this.demo_image_.image_data })) : null,),
                m('.col-6.py-1',
                  m('.row.mt-4', m('.col', this.demo_persone_ ? m('p.persone-name.mb-1', m('span', this.demo_persone_.full_name)) : null)),
                  m('.row', m('.col', 'Выход')))
              ]),
            ]),
            m('.card-footer.card-footer-success.card-footer-status', m('.row.row-status.no-gutters', m('.col-6', 'Совершён проход по профилю доступа'))),
          ]),
          m('.card.card-security-small.shadow.mb-2', [
            m('.card-top-plank.add-label-out',
              m('.label-out-bottom-right', [
                m('.angle'),
                m('span', '18:13')
              ])),
            m('.card-body.py-0', [
              m('.row', [
                m('.col-6', this.demo_image_ ? m('.persone-photo', m('img.img-fluid', { src: this.demo_image_.image_data })) : null,),
                m('.col-6.py-1',
                  m('.row.mt-4', m('.col', this.demo_persone_ ? m('p.persone-name.mb-1', m('span', this.demo_persone_.full_name)) : null)),
                  m('.row', m('.col', 'Выход')))
              ]),
            ]),
            m('.card-footer.card-footer-success.card-footer-status', m('.row.row-status.no-gutters', m('.col-6', 'Совершён проход по профилю доступа'))),
          ]),
        ])
      ])
    ])
  }
}
