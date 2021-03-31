import m from 'mithril'
import UserNotificationModel from '../models/user-notification'
import DeviceModel from '../models/device'
// import AuthService from '../services/auth'

export default class notificationCard {
  constructor() {
    this.fullwidth_ = true

    this.activeNotifications_ = []
    this.notification_shift_ = 0
    this.notification_shift_uno_ = 0
    this.notification_shift_max_ = 0
    this.notification_height_max_ = 0 //! check use

    this.show_cntrl_btn_ = false

    this.onWindowsResizeFunc_ = () => {}
  }

  oninit() {}

  oncreate() {
    let notifyDevices = []

    DeviceModel.loadAllNotifications()
      .then(loaded => {
        notifyDevices = loaded
        // return AuthService.role === 'admin' ? UserNotificationModel.loadAll() : []
        UserNotificationModel.loadAll()
      })
      .then(notifications => {
        this.activeNotifications_ = []
        notifyDevices.forEach(device => device.subdevices.forEach(sub => {
          if (sub.notification) {
            const notification = notifications.find(item => item.uuid === sub.notification)
            if (!notification) { return }
            if ((notification.sensor_type === 'NC' && sub.state !== 1) || (notification.sensor_type === 'NO' && sub.state === '1')) {
              const dsc = `${device.name} -> ${sub.address}`
              if (notification.active_devs) {
                notification.active_devs.push(dsc)
              } else {
                this.activeNotifications_.push(notification)
                notification.active_devs = [dsc]
              }
            }
          }
        }))

        // if (this.activeNotifications_.length) { this.createNotificationsCard() }
      })
  }

  onupdate() {}

  onWindowsResize() {
    let shift_max_ = 0
    for (const li of document.querySelectorAll('#notifications_card li').values()) {
      shift_max_ += li.offsetHeight
    }

    const itemLi = document.querySelector('#notifications_card li.fail-item')
    if (itemLi) {
      this.failure_shift_uno_ = itemLi.offsetHeight
      this.failure_height_max_ = this.failure_shift_uno_ * 8 + 32
      shift_max_ -= (this.failure_height_max_)
    }

    if (this.failure_shift_max_ !== shift_max_) {
      document.getElementById('notifications_card').style.height = `${this.failure_shift_uno_ * 8 + 32}px`
      this.failure_shift_max_ = shift_max_
      this.checkValShifth()
    }
  }

  view() {
    return m('.card.shadow.mb-3', [
      m('.card-header', m('h4', 'Активные оповещения')),
      m('.card-body', [
        m('ul#notifications_card.list-group.list-group-flush.overflow-y', [
          m('li.list-group-item.py-1', { style: 'z-index: 100' }, m('.form-row', [
            m('.col-1', m('strong', '#')),
            m('.col-6', m('strong', 'Оповещение')),
            m('.col', m('strong', 'Устройства'))
          ])),
          this.activeNotifications_.map((notification, idx) => m('li.list-group-item.py-1', [
            m('.form-row', [
              m('.col-1', m('strong', idx + 1)),
              m(`.col-6.${notification.text_class}`, m('a', { href: '/skd/notifications', oncreate: m.route.link }, notification.state_description)),
              m('.col', notification.active_devs.map((dev, idx2) => m('p', { key: idx2 }, dev)))
            ])
          ]))
        ])
      ])
    ])
  }
}
