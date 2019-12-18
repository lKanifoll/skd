'use strict'
import m from 'mithril'
import Status from '../status'
import UserNotificationModel from '../../models/user-notification'
import DeviceModel from '../../models/device'
import validator from 'validator'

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
            if (sub.type === 'input') { subs.push(sub.id) }
          })
        })

        this.mCtlDevices_.forEach((_value, key) => this.controllers_.push(key))
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/skd/notifications' }) }
        this.status_.error = `Ошибка при загрузке данных: ${err.message}`
      })
  }

  onremove() {
    m.mount(document.getElementById('skd_notifications_status'), null)
  }

  saveNotification(notification) {

  }

  createNotification() {
    this.notifications_.push(this.newNotification_)
    const eCode = this.newNotification_.error_code
    this.newNotification_ = new UserNotificationModel()
    this.newNotification_.error_code = eCode ? eCode + 1 : 4001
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
    this.notifications_ = this.notifications_.filter(item => item.uuid !== notification.uuid)
  }

  onAddDevice(notification) {
    notification.addDevice(...notification.subdevice.split(':'))
  }

  createDevicesList(notification) {
    return m('.mt-2.text-center', [
      m('button.btn.btn-block.btn-link.text-dark', { type: 'button' }, [
        m('i.fas.fa-angle-double-down'),
        m('strong', ' Список датчиков '),
        m('i.fas.fa-angle-double-down'),
      ]),

      notification.devices.map(dev => m('.form-inline.mb-2', [
        m('button.btn.btn-outline-danger.mr-2', { type: 'button', onclick: () => notification.removeDevice(...dev.split(':')) }, m('i.fas.fa-trash-alt')),
        dev
      ])),

      m('.form-inline', [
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
          this.controllers_.map(ctl => m('option', { value: ctl, selected: notification.controller === ctl }, ctl))
        ]),

        notification.controller ?
          m('select.custom-select', {
            value: notification.subdevice,
            onchange: m.withAttr('value', value => notification.subdevice = value)
          }, [
            notification.subdevice ? null : m('option', { value: '', selected: !notification.subdevice }, 'Выберите датчик'),
            this.mCtlDevices_.get(notification.controller).map(sub => {
              return m('option', { value: sub, selected: sub === notification.subdevice }, sub)
            })
          ]) : null
      ])
    ])
  }

  createNotificationForm(notification) {
    const isNew = notification.uuid === this.newNotification_.uuid
    return m('form.card.shadow.mb-4', { onsubmit: event => { event.preventDefault(); isNew ? this.createNotification() : this.saveNotification() } }, [
      m('.card-header.d-flex.justify-content-end', [
        isNew ?
          m('button.btn', {
            type: 'submit',
            class: 'btn-outline-success',
          }, m('i.fas.fa-plus')):
          m('', [
            m('button.btn.btn-outline-dark.mr-1', { type: 'submit' }, m('i.far.fa-save')),
            m('button.btn.btn-outline-danger', { type: 'button', onclick: this.onDeleteNotification.bind(this, notification) }, m('i.fas.fa-trash-alt'))
          ])
      ]),
      m('.card-body', [
        // Signal up notification type
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Тип события при появлении сигнала')),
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

        // Signal down notification type
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Тип события при пропадании сигнала')),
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

        // Error code
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Код ошибки')),
          m('input.form-control', {
            type: 'text',
            placeholder: 'Код ошибки',
            value: notification.error_code,
            oninput: this.onSetErrorCode.bind(this, notification)
          }),
          m('.invalid-feedback', 'Код ошибки должен быть числом в пределах от 4001 до 4999'),
        ]),

        // Reason
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Описание события')),
          m('textarea.form-control', {
            placeholder: 'Описание события',
            value: notification.reason,
            oninput: m.withAttr('value', value => notification.reason = value)
          }),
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
        this.notifications_.map(notification => m('.col-auto', [
          this.createNotificationForm(notification)
        ])),
        m('.col-auto', this.createNotificationForm(this.newNotification_))
      ]) // ul
    ])
  }
}
