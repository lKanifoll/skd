'use strict'
import m from 'mithril'
import Status from '../status'
import UserNotificationModel from '../../models/user-notification'

export default class SkdNotifications {
  constructor() {
    this.notifications_ = []
    this.status_ = new Status()
    this.newNotification_ = new UserNotificationModel()
  }

  oncreate() {
    m.mount(document.getElementById('skd_notifications_status'), this.status_)
    UserNotificationModel.loadAll()
      .then(notifications => this.notifications_ = notifications)
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/skd/notifications' }) }
        this.status_.error = `Ошибка при загрузке данных: ${err.message}`
      })
  }

  onremove() {
    m.mount(document.getElementById('skd_notifications_status'), null)
  }

  saveNotification() {

  }

  createNotificationForm(notification) {
    return m('form.form-inline', [
      m('button.btn.btn-outline-success.btn-sm.mr-2.my-1', {
        type: 'submit',
        onclick: this.saveNotification.bind(this, notification)
      }, m('i.fas.fa-trash-alt')),
      m('select.custom-select', [
        m('option', { value: 'INFO', selected: notification.type === 'INFO' }, 'Информационное сообщение')
      ])
    ])
  }

  view() {
    return m('.container', [
      m('#skd_notifications_status'),

      // Notifications list
      m('ul.list-group-flush', [
        this.notifications_.map(notification => m('li.list-group-item', [
          ,
          m('')
        ])),
        m('li.list-group-item', )
      ]) // ul
    ])
  }
}
