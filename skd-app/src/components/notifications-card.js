import m from 'mithril'
import UserNotificationModel from '../models/user-notification'
import DeviceModel from '../models/device'
// import AuthService from '../services/auth'

export default class notificationCard {
  constructor() {
    this.fullwidth_ = true

    this.activeNotifications_ = []
    this.notification_li_ = []
    this.notification_max_list_ = 3
    this.notification_shift_ = 0
    this.notification_shift_uno_ = 0
    this.notification_shift_max_ = 0
    this.notification_height_max_ = 0 //! check use

    this.show_cntrl_btn_ = false
    this.selectedNotification_ = null
    this.selected_last_ = null

    this.onWindowsResizeFunc_ = () => {}
  }

  oninit() {}

  oncreate() {
    let notifyDevices = []

    DeviceModel.loadAllNotifications()
      .then(loaded => {
        notifyDevices = loaded
        // return AuthService.role === 'admin' ? UserNotificationModel.loadAll() : []
        return UserNotificationModel.loadAll()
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
      .then(() => {
        // console.log(this.activeNotifications_)
      })
  }

  onupdate() {
    if (document.querySelector('#notifications_card li.notification-item') && this.notification_shift_uno_ !== document.querySelector('#notifications_card li.notification-item').offsetHeight) {
      this.onWindowsResize()
    }
    if (this.selected_last !== this.selectedNotification_) {
      this.selected_last = this.selectedNotification_
      this.onWindowsResize()
    }
  }

  onremove() {
    window.removeEventListener('resize', this.onWindowsResizeFunc_)
  }

  preventDefault(e) {
    e.preventDefault()
  }

  onWindowsResize() {
    let shift_max_ = 0
    for (const li of document.querySelectorAll('#notifications_card li').values()) {
      shift_max_ += li.offsetHeight
    }

    const itemLi = document.querySelector('#notifications_card li.notification-item')
    const countItemLi = document.querySelectorAll('#notifications_card li.notification-item').length
    if (itemLi) {
      this.notification_max_list_ = countItemLi > this.notification_max_list_ ? this.notification_max_list_ : countItemLi
      this.notification_shift_uno_ = itemLi.offsetHeight
      this.notification_height_max_ = this.notification_shift_uno_ * this.notification_max_list_ + 32
      this.notification_height_max_ = this.notification_height_max_ < 298 ? this.notification_height_max_ : 298
      shift_max_ -= (this.notification_height_max_)
    }

    if (this.notification_shift_max_ !== shift_max_) {
      document.getElementById('notifications_card').style.height = `${this.notification_height_max_}px`
      this.notification_shift_max_ = shift_max_
      this.checkValShifth()
    }
  }

  checkValShifth() {
    this.notification_shift_ = this.notification_shift_ > 0 ? 0 : this.notification_shift_
    this.notification_shift_ = this.notification_shift_ < this.notification_shift_max_ * -1 ? this.notification_shift_max_ * -1 : this.notification_shift_
    m.redraw()
  }

  view() {
    return this.activeNotifications_.length ? m('.col', m('.card.shadow.mb-3', [
      m('.card-header', m('h4', 'Активные оповещения')),
      m('.card-body', [
        m('ul#notifications_card.list-group.list-group-flush', {
          style: `overflow: hidden; height: ${this.notification_height_max_}px`,
          onmouseenter: () => {
            if (this.selectedNotification_ === null) {
              window.addEventListener('DOMMouseScroll', this.preventDefault, false)
              window.addEventListener('onwheel' in document.createElement('div') ? 'wheel' : 'mousewheel', this.preventDefault, { passive: false })
            }
          },
          onmouseleave: () => {
            if (this.selectedNotification_ !== null) {
              window.removeEventListener('DOMMouseScroll', this.preventDefault, false)
              window.removeEventListener('onwheel' in document.createElement('div') ? 'wheel' : 'mousewheel', this.preventDefault, { passive: false })
            }
          },
          onwheel: (e) => {
            if (this.selectedNotification_ === null) {
              if (e.deltaY > 0) {
                this.notification_shift_ -= this.notification_shift_uno_ * 2
              } else {
                this.notification_shift_ += this.notification_shift_uno_ * 2
              }
              this.checkValShifth()
            }
          },
        }, [
          m('li.list-group-item.py-1', { style: 'z-index: 100' }, m('.form-row', [
            m('.col.text-right', { style: 'max-width: 2.5em' }, m('strong', '#')),
            m('.col-11', m('strong', 'Оповещение/Устройства'))
          ])),
          this.activeNotifications_.map((notification, idx) => m(`li.list-group-item.notification-item.py-2${this.selectedNotification_ === notification.uuid ? '.px-0' : ''}`, {
            style: `position: relative; top: ${this.notification_shift_}px; transition-propert: top; transition-duration: .3s;`,
            onclick: e => {
              if (notification.active_devs.length > 1) {
                this.selectedNotification_ = notification.uuid
                this.notification_shift_ = -(idx * this.notification_shift_uno_)

                window.removeEventListener('DOMMouseScroll', this.preventDefault, false)
                window.removeEventListener('onwheel' in document.createElement('div') ? 'wheel' : 'mousewheel', this.preventDefault, { passive: false })
              }
              e.stopPropagation()
            }
          }, [
            this.selectedNotification_ !== notification.uuid ? m('.form-row.align-items-center', [
              m('.col.text-right', { style: 'max-width: 2.5em' }, m('strong', idx + 1)),
              m('.col-10.title-cell', { style: `height: ${this.notification_li_[idx] || 'auto'}` }, m('.form-row.align-items-center', [
                m('.col-xl-6', m(`a${notification.text_class ? `.${notification.text_class}` : ''}`, { href: '/skd/notifications', oncreate: m.route.link }, notification.state_description)),
                m('.col-xl-6', { style: 'overflow-hidden' }, [
                  m('p.mb-1', notification.active_devs[0], notification.active_devs.length > 1 ? '...' : ''),
                ]),
              ])),
              notification.active_devs.length > 1 ? m('.col-auto.d-flex', m('span.btn.btn-outline-danger.align-self-end', m('strong', `+${notification.active_devs.length - 1}`))) : ''
            ]) : m('', m('.px-2', [
              m('button.btn.btn-outline-secondary', {
                type: 'button',
                style: 'position: absolute; top: 12px; right: 12px; z-index: 1000;',
                onclick: e => {
                  this.selectedNotification_ = null

                  window.addEventListener('DOMMouseScroll', this.preventDefault, false)
                  window.addEventListener('onwheel' in document.createElement('div') ? 'wheel' : 'mousewheel', this.preventDefault, { passive: false })
                  this.checkValShifth()
                  e.stopPropagation()
                }
              }, m('i.fas.fa-times')),
              m('.form-row', m('.col.offset-1', m(`strong${notification.text_class ? `.${notification.text_class}` : ''}`, notification.state_description))),
              m('.form-row', { style: `max-height: ${this.notification_height_max_ - 62}px; overflow-y: auto` },
                m('.col.offset-1', notification.active_devs.map((dev, idx2) => m('p.mb-1', { key: idx2 }, dev))))]))
          ]))
        ])
      ])
    ])) : ''
  }
}
