import m from 'mithril'
import validator from 'validator'
import jquery from 'jquery'
import Status from '../status'
import UserNotificationModel from '../../models/user-notification'
import DeviceModel from '../../models/device'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import CustomDialog from '../common/custom-dialog'
import Localized from '../../models/localiztion'

export default class SkdNotifications {
  constructor() {
    this.localized_ = new Localized()
    this.notifications_ = []
    this.mCtlDevices_ = new Map()
    this.controllers_ = []
    this.status_ = new Status()
    this.newNotification_ = new UserNotificationModel()
    this.points_ = []
    this.loading_ = false

    this.deleteDialog_ = {
      header: this.localized_.notificationDialogDeleteConfirm,
      body: null
    }
  }

  oncreate() {
    m.mount(document.getElementById('skd_notifications_status'), this.status_)
    this.loading_ = true
    UserNotificationModel.loadAll()
      .then(notifications => {
        this.notifications_ = notifications
        return DeviceModel.loadAll()
      })
      .then(devices => {
        devices.forEach(device => {
          let subs = this.mCtlDevices_.get(device.controller)
          if (!subs) { subs = []; this.mCtlDevices_.set(device.controller, subs) }
          device.subdevices.forEach(sub => {
            if (sub.type === 'input') { subs.push(sub) }
          })
        })

        this.mCtlDevices_.forEach((value, key) => { this.controllers_.push(key); value.sort() })
        this.controllers_.sort()
        this.notifications_.forEach(notification => notification.setupDevices(devices))
        return AccessPointsFactory.loadAll()
      })
      .then(points => {
        this.points_ = points
        this.loading_ = false
      })
      .catch(err => {
        this.onError(err, this.localized_.statusErrorLoadData)
        this.loading_ = false
      })
  }

  onremove() {
    m.mount(document.getElementById('skd_notifications_status'), null)
  }

  onError(err, message) {
    if (err.status === 401) { m.route.set('/login', { redirect: '/skd/notifications' }); return }
    this.status_.error = `${message}: ${err.message}`
  }

  validate(notification) {
    if (notification.error_code && (notification.error_code < 4001 || notification.error_code > 4999)) {
      return false
    }

    if (!notification.state_description) {
      return false
    }

    return true
  }

  onSaveNotification(notification) {
    if (!this.validate) { return }

    notification.saving = true
    notification.save()
      .then(() => { notification.saving = false })
      .catch(err => { this.onError(err, this.localized_.notificationErrorSave); notification.saving = false })
  }

  onCreateNotification(notification) {
    if (!this.validate) { return }

    notification.saving = true
    notification.create()
      .then(() => {
        this.notifications_.push(this.newNotification_)
        const eCode = this.newNotification_.error_code
        this.newNotification_ = new UserNotificationModel()
        this.newNotification_.error_code = eCode ? eCode + 1 : 4001
        notification.saving = false
        m.redraw()
      })
      .catch(err => { this.onError(err, this.localized_.notificationErrorCreate); notification.saving = false })
  }

  onSetErrorCode(notification, event) {
    const value = event.target.value
    if (!value) { notification.error_code = ''; return }
    if (value && !validator.isNumeric(value)) { return }

    notification.error_code = value
    const code = Number.parseInt(value, 10)
    if (Number.isNaN(code) || code < 4001 || code >= 5000) {
      event.target.classList.add('is-invalid')
    } else {
      notification.error_code = code
      event.target.classList.remove('is-invalid')
    }
  }

  onDeleteNotification(notification) {
    notification.deleting = true
    notification.delete()
      .then(() => {
        this.notifications_ = this.notifications_.filter(item => item.uuid !== notification.uuid)
        notification.deleting = false
      })
      .catch(err => { this.onError(err, this.localized_.notificationErrorDelete); notification.deleting = false })
  }

  async showDeleteDialog(notification) {
    this.deleteDialog_.body = m(
      CustomDialog,
      {
        header: this.deleteDialog_.header,
        confirmCb: async () => {
          await this.onDeleteNotification(notification)
          this.deleteDialog_.body = null
        },
        cancelCb: () => { this.deleteDialog_.body = null; m.redraw() }
      }
    )
  }

  onAddDevice(notification) {
    notification.addSubdevice(notification.subdevice)
    notification.subdevice = null
  }

  onSetReason(event, notification, signal) {
    notification[`${signal}_reason`] = event.target.value
    if (!event.target.value) {
      event.target.classList.add('is-invalid')
    } else {
      event.target.classList.remove('is-invalid')
    }
  }

  createDevicesList(notification) {
    return m('.mt-2.text-center', [
      m(`button.btn.btn-block.btn-link.text-dark#${notification.uuid}_collapse_btn`, {
        type: 'button',
        'data-toggle': 'collapse',
        'data-target': `${notification.uuid}`,
        'aria-controls': `${notification.uuid}`,
        'aria-expanded': false,
        onclick: () => jquery(`#${notification.uuid}`).collapse('toggle')
      }, [m('i.fas.fa-angle-double-down'), m('strong', ` ${this.localized_.notificationListSensor} (${notification.subdevices.length}) `), m('i.fas.fa-angle-double-down')]),

      m(`ul.list-group.collapse#${notification.uuid}`, [
      // Added
        notification.subdevices.map(sub => m('li.list-group-item',
          m('.row.align-items-center', [
            m('.col-auto', m('button.btn.btn-outline-danger.mr-2', { type: 'button', onclick: () => notification.removeSubdevice(sub) }, m('i.fas.fa-trash-alt'))),
            m('.col.text-left', sub.name ? `${sub.device.name} -> ${sub.name}` : sub)
          ]))),

        // Add new
        m('li.list-group-item.text-left', [
          m('.form-row', [
            m('.col-auto',
              m('button.btn.btn-outline-success.mr-2', {
                type: 'button',
                onclick: this.onAddDevice.bind(this, notification),
                disabled: !notification.subdevice
              }, m('i.fas.fa-plus'))),
            m('.col',
              m('select.custom-select.mr-1', {
                value: notification.controller,
                onchange: m.withAttr('value', value => { notification.controller = value })
              }, [
                notification.controller ? null : m('option', { value: '', selected: !notification.controller }, this.localized_.notificationSelectConrollerDefault),
                this.controllers_.map(ctl => m('option', { value: ctl, key: ctl, selected: notification.controller === ctl }, ctl))
              ])),
            m('.col',
              notification.controller
                ? m('select.custom-select', {
                  value: notification.subdevice ? notification.subdevice.id : '',
                  onchange: m.withAttr('value', value => {
                    notification.subdevice = this.mCtlDevices_.get(notification.controller).find(sub => sub.id === value)
                  })
                }, [
                  notification.subdevice ? null : m('option', { value: '', selected: !notification.subdevice }, this.localized_.notificationSelectReaderDefault),
                  this.mCtlDevices_.get(notification.controller).filter(sub => !sub.notification).map(sub => m('option', {
                    value: sub.id,
                    key: sub.id,
                    selected: sub.id === notification.subdevice
                  }, `${sub.device.name} -> ${sub.name}`))
                ])
                : null),
          ]) // .form-row
        ])
      ]) // collapse

    ]) // return
  }

  createNotificationForm(notification) {
    const isNew = notification.uuid === this.newNotification_.uuid
    return m('form.card.mb-4.card-profile-point', {
      onsubmit: event => {
        event.preventDefault()
        if (isNew) { this.onCreateNotification(notification) } else { this.onSaveNotification(notification) }
      }
    }, [
      m('.card-header.d-flex.justify-content-end', [
        isNew
          ? m('button.btn.btn-outline-success', { type: 'submit', disabled: !this.validate(notification) }, notification.saving_ ? m('.spinner-grow.spinner-grow-sm') : m('i.fas.fa-plus'))
          : m('', [
            m('button.btn.btn-outline-dark.mr-1', { type: 'submit', disabled: !this.validate(notification) }, m('i.far.fa-save')),
            m('button.btn.btn-outline-danger', {
              type: 'button',
              onclick: () => this.showDeleteDialog(notification)
            }, notification.deleting ? m('.spinner-grow.spinner-grow-sm') : m('i.fas.fa-trash-alt'))
          ])
      ]),
      m('.card-body', [

        // Error code
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', this.localized_.notificationInputErrorCodeLabel)),
          m('input.form-control', {
            type: 'text',
            placeholder: this.localized_.notificationInputErrorCodePlaceholder,
            value: notification.error_code,
            oninput: this.onSetErrorCode.bind(this, notification)
          }),
          m('.invalid-feedback', this.localized_.notificationInputErrorCodeInvalidFeedback),
        ]),

        // Sensor type
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', this.localized_.apAutoTypeSensorLabel)),
          m('select.custom-select', {
            value: notification.sensor_type,
            onchange: m.withAttr('value', value => { notification.sensor_type = value })
          }, [
            m('option', { value: 'NC', selected: notification.sensor_type === 'NC' }, this.localized_.apAutoTypeSensorNcValue),
            m('option', { value: 'NO', selected: notification.sensor_type === 'NO' }, this.localized_.apAutoTypeSensorNoValue)
          ])
        ]),

        // Access point to check
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', this.localized_.notificationExtConnditionsLabel)),
          m('select.custom-select', {
            value: notification.conditional,
            onchange: m.withAttr('value', value => { notification.conditional = value === 'true' })
          }, [
            m('option', { value: 'false', selected: !notification.conditional }, this.localized_.notificationExtConnditionsFalse),
            m('option', { value: 'true', selected: notification.conditional }, this.localized_.notificationExtConnditionsTrue)
          ])
        ]),

        notification.conditional
          ? m('.input-group.mb-1', [
            m('.input-group-prepend', m('span.input-group-text', this.localized_.notificationSecureAccesPointLabel)),
            m('select.custom-select', {
              value: notification.access_point,
              onchange: m.withAttr('value', value => { notification.access_point = value })
            }, [
              m('option', { value: '', selected: notification.access_point }, ''),
              this.points_.map(point => m('option', { key: point.uuid, value: point.uuid, selected: notification.access_point === point.uuid }, point.name))
            ])
          ])
          : null,

        // Notification type
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', this.localized_.notificationChangeStateLabel)),
          m('select.custom-select', {
            value: notification.notification_type,
            class: notification.text_class,
            onchange: m.withAttr('value', value => { notification.notification_type = value })
          }, [
            m('option.text-warning', { value: 'WARN', selected: notification.notification_type === 'WARN' }, this.localized_.notificationStateWarningValue),
            m('option.text-danger', { value: 'ALERT', selected: notification.notification_type === 'ALERT' }, this.localized_.notificationStateAlertValue)
          ]),
        ]),

        // State description
        m('.input-group.mb-3', [
          m('.input-group-prepend', m('span.input-group-text', this.localized_.notificationDescriptionStateLabel)),
          m('textarea.form-control', {
            placeholder: this.localized_.notificationDescriptionStatePlaceholder,
            required: true,
            value: notification.state_description,
            oninput: m.withAttr('value', value => { notification.state_description = value })
          }),
          m('.invalid-feedback', this.localized_.notificationDescriptionStateInvalidFeedback)
        ]),

        this.createDevicesList(notification),

      ]) // card-body
    ]) // form
  }

  view() {
    return m('', [
      m('#skd_notifications_status'),

      // Notifications list
      m('.row', [
        m('.col-xl-6', this.createNotificationForm(this.newNotification_)),
        this.notifications_.map(notification => m('.col-xl-6', { key: notification.uuid }, [
          this.createNotificationForm(notification)
        ]))
      ]), // ul
      this.deleteDialog_.body
    ])
  }
}
