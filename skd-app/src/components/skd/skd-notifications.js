'use strict'
import m from 'mithril'
import Status from '../status'
import UserNotificationModel from '../../models/user-notification'
import DeviceModel from '../../models/device'
import validator from 'validator'
import jquery from 'jquery'

export default class SkdNotifications {
  constructor() {
    this.notifications_ = []
    this.mCtlDevices_ = new Map()
    this.controllers_ = []
    this.status_ = new Status()
    this.newNotification_ = new UserNotificationModel()
  }

  oncreate() {
    m.mount(document.getElementById('skd_notifications_status'), this.status_)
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
      })
      .catch(err => this.onError(err, 'Ошибка при загрузке данных'))
  }

  onremove() {
    m.mount(document.getElementById('skd_notifications_status'), null)
  }

  onError(err, message) {
    if (err.status === 401) { return m.route.set('/login', { redirect: '/skd/notifications' }) }
    this.status_.error = `${message}: ${err.message}`
  }

  validate(notification) {
    if (notification.error_code && (notification.error_code < 4001 || notification.error_code > 4999)) {
      return false
    }

    if (!notification.up_reason) {
      return false
    }
    if (!notification.down_reason) {
      return false
    }

    return true
  }

  onSaveNotification(notification) {
    if (!this.validate) { return }

    notification.saving = true
    notification.save()
      .then(() => notification.saving = false)
      .catch(err => { this.onError(err, 'Ошибка при сохранении оповещения'); notification.saving = false })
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
      .catch(err => { this.onError(err, 'Не удалось создать новое оповещение'); notification.saving = false })
  }

  onSetErrorCode(notification, event) {
    const value = event.target.value
    if (!validator.isNumeric(value)) { return }

    notification.error_code = value
    const code = parseInt(value, 10)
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
      .catch(err => { this.onError(err, 'Не удалось удалить оповещение'); notification.deleting = false })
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
      m('button.btn.btn-block.btn-link.text-dark#' + notification.uuid + '_collapse_btn', {
        type: 'button',
        'data-toggle': 'collapse',
        'data-target': `${notification.uuid}`,
        'aria-controls': `${notification.uuid}`,
        'aria-expanded': false,
        onclick: () => jquery(`#${notification.uuid}`).collapse('toggle')
      }, [m('i.fas.fa-angle-double-down'), m('strong', ' Список датчиков '), m('i.fas.fa-angle-double-down')]),

      m('ul.list-group.collapse#' + notification.uuid, [
        // Added
        notification.subdevices.map(sub => m('li.list-group-item.text-left.form-inline', [
          m('button.btn.btn-outline-danger.mr-2', { type: 'button', onclick: () => notification.removeSubdevice(sub) }, m('i.fas.fa-trash-alt')),
          `${sub.device.name} -> ${sub.name}`
        ])),

        // Add new
        m('li.list-group-item.form-inline.text-left', [
          m('button.btn.btn-outline-success.mr-2', {
            type: 'button',
            onclick: this.onAddDevice.bind(this, notification),
            disabled: !notification.subdevice
          }, m('i.fas.fa-plus')),
          m('select.custom-select.mr-1', {
            value: notification.controller,
            onchange: m.withAttr('value', value => notification.controller = value)
          }, [
            notification.controller ? null : m('option', { value: '', selected: !notification.controller }, 'Выберите контроллер'),
            this.controllers_.map(ctl => m('option', { value: ctl, key: ctl, selected: notification.controller === ctl }, ctl))
          ]),

          notification.controller ?
            m('select.custom-select', {
              value: notification.subdevice ? notification.subdevice.id : '',
              onchange: m.withAttr('value', value => {
                notification.subdevice = this.mCtlDevices_.get(notification.controller).find(sub => sub.id === value)
              })
            }, [
              notification.subdevice ? null : m('option', { value: '', selected: !notification.subdevice }, 'Выберите датчик'),
              this.mCtlDevices_.get(notification.controller).filter(sub => !sub.notification).map(sub => {
                return m('option', { value: sub.id, key: sub.id, selected: sub.id === notification.subdevice },`${sub.device.name} -> ${sub.name}`)
              })
            ]) : null
        ]) // .form-inline
      ]) // collapse

    ]) // return
  }

  createNotificationForm(notification) {
    const isNew = notification.uuid === this.newNotification_.uuid
    return m('form.card.mb-4.card-profile-point', { onsubmit: event => { event.preventDefault(); isNew ? this.onCreateNotification(notification) : this.onSaveNotification(notification) } }, [
      m('.card-header.d-flex.justify-content-end', [
        isNew ?
          m('button.btn.btn-outline-success', { type: 'submit', disabled: !this.validate(notification) }, notification.saving_ ? m('.spinner-grow.spinner-grow-sm') : m('i.fas.fa-plus')):
          m('', [
            m('button.btn.btn-outline-dark.mr-1', { type: 'submit', disabled: !this.validate(notification) }, m('i.far.fa-save')),
            m('button.btn.btn-outline-danger', {
              type: 'button',
              onclick: this.onDeleteNotification.bind(this, notification)
            }, notification.deleting  ? m('.spinner-grow.spinner-grow-sm') : m('i.fas.fa-trash-alt'))
          ])
      ]),
      m('.card-body', [
        
        // Error code
        m('.input-group.mb-3', [
          m('.input-group-prepend', m('span.input-group-text', 'Код ошибки')),
          m('input.form-control', {
            type: 'text',
            placeholder: 'Код ошибки',
            value: notification.error_code,
            oninput: this.onSetErrorCode.bind(this, notification)
          }),
          m('.invalid-feedback', 'Код ошибки должен быть числом в пределах от 4001 до 4999'),
        ]),

        // Signal up
        m('h6.card-title', 'Появление сигнала'),
        // Notification type
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Тип события')),
          m('select.custom-select', {
            value: notification.up_type,
            class: notification.up_text_class,
            onchange: m.withAttr('value', value => notification.up_type = value)
          }, [
            m('option.text-primary', { value: 'INFO', selected: notification.up_type === 'INFO'}, 'Информационное сообщение'),
            m('option.text-warning', { value: 'WARN', selected: notification.up_type === 'WARN' }, 'Предупреждение'),
            m('option.text-danger', { value: 'ALERT', selected: notification.up_type === 'ALERT' }, 'Тревога')
          ]),
        ]),
        // Notification reason
        m('.input-group.mb-3', [
          m('.input-group-prepend', m('span.input-group-text', 'Описание события')),
          m('textarea.form-control', {
            placeholder: 'Описание события',
            required: true,
            value: notification.up_reason,
            oninput: event => this.onSetReason(event, notification, 'up')
          }),
          m('.invalid-feedback', 'Необходимо указать описание события')
        ]),

        // Signal down
        m('h6.card-title', 'Пропадание сигнала'),
        // Notification type
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Тип события')),
          m('select.custom-select', {
            value: notification.down_type,
            class: notification.down_text_class,
            onchange: m.withAttr('value', value => notification.down_type = value)
          }, [
            m('option.text-primary', { value: 'INFO', selected: notification.down_type === 'INFO'}, 'Информационное сообщение'),
            m('option.text-warning', { value: 'WARN', selected: notification.down_type === 'WARN' }, 'Предупреждение'),
            m('option.text-danger', { value: 'ALERT', selected: notification.down_type === 'ALERT' }, 'Тревога')
          ]),
        ]),

        // Notification reason
        m('.input-group.mb-3', [
          m('.input-group-prepend', m('span.input-group-text', 'Описание события')),
          m('textarea.form-control', {
            placeholder: 'Описание события',
            required: true,
            value: notification.down_reason,
            oninput: event => this.onSetReason(event, notification, 'down')
          }),
          m('.invalid-feedback', 'Необходимо указать описание события')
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
        this.notifications_.map(notification => m('.col-auto', { key: notification.uuid }, [
          this.createNotificationForm(notification)
        ])),
        m('.col-auto', this.createNotificationForm(this.newNotification_))
      ]) // ul
    ])
  }
}
