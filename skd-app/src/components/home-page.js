'use strict'
import m from 'mithril'
import Chart from 'chart.js'
import { DateTime } from 'luxon'
import Status from './status'
import AccessEventModel from '../models/access-event'
import NotificationEventModel from '../models/notification-event'
import DeviceModel from '../models/device'
import AuthService from '../services/auth'
import UserNotificationModel from '../models/user-notification'
import QRCode from 'qrcode'
import EventCard from './event-card'
import listener from '../services/sse-listener'

const MAX_ALERTS = 10

export default class HomePage {
  constructor() {
    this.status_ = new Status()
    this.weekChart_ = null
    this.dayChart_ = null
    this.accessChart_ = null
    this.failureDevs_ = []
    this.activeNotifications_ = []

    this.alerts_ =[]
    this.selectedAlert_ = null

    this.onClick_ = event => {
      if (this.selectedAlert_ !== null && event.target.closest('[events_table]') === null) {
        this.selectedAlert_ = null
        m.redraw()
      }
    }

    this.onNotificationEvent = this.onNotificationEvent.bind(this)
  }

  oninit() {
    if (AuthService.role === 'user') {
      m.route.set('/journal')
    }
    listener.subscribe('notification', this.onNotificationEvent)
  }

  onNotificationEvent(message) {
    try {
      const data = JSON.parse(message)
      if (data.type === 'INFO') { return }
      const event = new NotificationEventModel(data)
      event.new = true
      this.alerts_.unshift(event)
      if (this.alerts_.length > MAX_ALERTS) { this.alerts_.length = MAX_ALERTS }
    } catch (err) {
      this.status_.error = `Ошибка при обработке нового события тревоги: ${err.message}`
    }
    m.redraw()
  }

  oncreate() {
    m.mount(document.getElementById('home_page_status'), this.status_)
    document.body.addEventListener('click', this.onClick_)

    const canvas = document.getElementById('qr_canvas')
    QRCode.toCanvas(canvas, window.location.toString(), { errorCorrectionLevel: 'H', width: 250 })
      .then(() => { canvas.style.width = '100%'; canvas.style.height = 'auto' })

    this.onUpdateWeekAccess()
    this.onUpdateDayAccess()

    let notifyDevices = []
    NotificationEventModel.find(new Date(DateTime.local().minus({ week: 1 }).startOf('day').toMillis()))
      .then(res => {
        this.alerts_ = res.events.filter(event => event.event_type !== 'INFO')
        if (this.alerts_.length > MAX_ALERTS) { this.alerts_.length = MAX_ALERTS }
        return AuthService.role === 'admin' ? DeviceModel.loadAllErrors() : []
      })
      .then(devices => {
        this.failureDevs_ = []
        devices.forEach(device => {
          if (device.has_error || !device.has_link || device.body_opened) {
            this.failureDevs_.push(device)
          }
        })

        if (this.failureDevs_.length) { this.createFailureCard() }

        return AuthService.role === 'admin' ? DeviceModel.loadAllNotifications() : []
      })
      .then(loaded => {
        notifyDevices = loaded
        return AuthService.role === 'admin' ? UserNotificationModel.loadAll() : []
      })
      .then(notifications => {
        this.activeNotifications_ = []
        notifyDevices.forEach(device => device.subdevices.forEach(sub => {
          if (sub.notification) {
            const notification = notifications.find(item => item.uuid === sub.notification)
            if (!notification) { return }
            if ((notification.sensor_type === 'NC' && sub.state != 1) || (notification.sensor_type === 'NO' && sub.state == '1')) {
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

        if (this.activeNotifications_.length) { this.createNotificationsCard() }
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login') }
        this.status_.error = `Ошибка при загрузке данных: ${err.message}`
      })
  }

  onremove() {
    document.body.removeEventListener('click', this.onClick_)
    listener.unsubscribe('notification', this.onNotificationEvent)

    if (this.weekChart_) {
      this.weekChart_.destroy()
      this.weekChart_ = null
    }
    if (this.dayChart_) {
      this.dayChart_.destroy()
      this.dayChart_ = null
    }
  }

  onDownloadManual() {
    const url = window.location.protocol + '//' + window.location.host + '/Manual.pdf'
    window.open(url)
  }

  onUpdateWeekAccess() {
    m.render(document.getElementById('week_access_btn'), m('.spinner-grow.spinner-grow-sm'))
    this.createWeekAccessChart()
      .then(() => {
        const element = document.getElementById('week_access_btn')
        m.render(element, m('i.fas.fa-sync-alt'))
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login') }
        this.status_.error = `Ошибка при загрузке проходов за неделю ${err.message}`
        const element = document.getElementById('week_access_btn')
        m.render(element, m('i.fas.fa-sync-alt'))
      })
  }

  onUpdateDayAccess() {
    m.render(document.getElementById('day_access_btn'), m('.spinner-grow.spinner-grow-sm'))
    this.createDayAccessChart()
      .then(() => {
        const element = document.getElementById('day_access_btn')
        m.render(element, m('i.fas.fa-sync-alt'))
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login') }
        this.status_.error = `Ошибка при загрузке проходов за неделю ${err.message}`
        const element = document.getElementById('day_access_btn')
        if (element) { m.render(element, m('i.fas.fa-sync-alt')) }
      })
  }

  createFailureCard() {
    const element = document.getElementById('failure_card')
    if (!element) { return }

    m.render(element, m('.card.shadow.mb-3', [
      m('.card-header', m('h4', 'Отказы оборудования')),
      m('.card-body', [
        m('table.table.table-hover', [
          m('thead', m('tr', [
            m('th', '#'),
            m('th', 'Устройство'),
            m('th', 'Статус')
          ])),
          m('tbody', [
            this.failureDevs_.map((device, idx) => {
              return m('tr', [
                m('th', { scope: 'row' }, idx + 1),
                m('td', m('a', { href: '/skd/device_list', oncreate: m.route.link }, device.name)),
                m('td', [
                  device.has_error ? m('i.fas.fa-circle.text-danger.mx-2') : null,
                  !device.has_link ? m('i.fas.fa-network-wired.text-danger.mx-2') : null,
                  device.body_opened ? m('i.fas.fa-lock-open.text-danger.mx-2') : null
                ])
              ])
            })
          ]) // tbody
        ]) // table
      ]) // card-body
    ]))
  }

  createNotificationsCard() {
    const element = document.getElementById('notifications_card')
    if (!element) { return }

    m.render(element, m('.card.shadow.mb-3', [
      m('.card-header', m('h4', 'Активные оповещения')),
      m('.card-body', [
        m('table.table.table-hover', [
          m('thead', m('tr', [
            m('th', '#'),
            m('th', 'Оповещение'),
            m('th', 'Устройства')
          ])),
          m('tbody', this.activeNotifications_.map((notification, idx) => {
            return m('tr', [
              m('td.strong', idx + 1),
              m('td.' + notification.text_class, m('a', { href: '/skd/notifications', oncreate: m.route.link }, notification.state_description)),
              m('td', notification.active_devs.map((dev, idx) => m('p', { key: idx }, dev)))
            ])
          }))
        ])
      ])
    ]))
  }

  createNotificationsAlerts() {
    return m('.card.shadow.mb-3', [
      m('.card-header', m('h4', 'Недавние тревоги')),
      m('.card-body', [
        m('.overflow-auto-x', 
          m('table.table.table-sm.table-hover', { events_table: true }, [
            m('thead', m('tr', ['Дата/Время', 'Событие', 'Источник', 'Контроллер'].map((item, idx) => m('td', { key: idx }, m('strong', item))))),
            m('tbody', { events_table: true }, this.alerts_.map((event, idx) => {
              if (event.uuid === this.selectedAlert_) {
                return m('tr', { key: idx }, m('td', { colspan: 4 }, m(EventCard, { event, on_close_cb: () => this.selectedAlert_ = null })))
              }
              return m('tr', {
                key: idx,
                class: event.new ? event.row_class : '',
                onclick: e => { this.selectedAlert_ = event.uuid; event.new = false; e.stopPropagation() },
                style: 'cursor: pointer'
              }, [
                m('td', event.date_time_string),
                m('td', { class: event.new ? '' : event.text_class, style: 'max-width: 640px' }, event.reason),
                m('td', event.author_link),
                m('td', event.controller)
              ])
            }))
          ])
        )
      ])
    ])
  }

  drawAccessChart(element, labels, data, colors, eventsCount, varName) {
    if (this[varName]) { this[varName].destroy() }

    m.render(element, null)
    m.render(element, m('canvas', {
      oncreate: vnode => {
        const ctx = vnode.dom.getContext('2d')
        this[varName] = new Chart(ctx, {
          type: 'bar',
          data: {
            labels,
            datasets: [{
              data,
              label: 'Проходы',
              backgroundColor: colors,
              fill: false,
              lineTension: 0.2
            }]
          },
          options: {
            title: {
              display: true,
              fontSize: 16,
              position: 'bottom',
              text: [`Всего проходов: ${eventsCount}`]
            },
            scales: { yAxes: [{ ticks: { min: 0, precision: 0 } }] },
            legend: { display: false }
          }
        })
      }
    }))
  }

  async createWeekAccessChart() {
    let cursor = DateTime.local().minus({ days: 6 }).startOf('day')
    const end = DateTime.local().endOf('day')
    const labels = []
    const data = []
    const colors = []

    let allCount = 0
    const now = DateTime.local()
    while (cursor < end) {
      const dayEnd = cursor.endOf('day')
      const count = await AccessEventModel.count(new Date(cursor.toMillis()), new Date(dayEnd.toMillis()))
      labels.push(cursor.weekdayLong)
      data.push(count)
      now.hasSame(cursor, 'week') ? colors.push('rgba(15, 150, 200, 0.4)') : colors.push('rgba(150, 150, 150, 0.4)')
      cursor = cursor.plus({ days: 1 })
      allCount += count
    }

    const element = document.getElementById('week_access_chart')
    if (!element) { return }
    this.drawAccessChart(element, labels, data, colors, allCount, 'weekChart_')
  }

  async createDayAccessChart() {
    let cursor = DateTime.local().minus({ hours: 23 }).startOf('hour')
    const end = DateTime.local().endOf('hour')
    const labels = []
    const data = []
    const colors = []

    const now = DateTime.local()
    let allCount = 0
    while (cursor <= end) {
      const hourEnd = cursor.endOf('hour')
      const count = await AccessEventModel.count(new Date(cursor.toMillis()), new Date(hourEnd.toMillis()))
      labels.push(cursor.toFormat('HH:mm'))
      data.push(count)
      now.hasSame(cursor, 'day') ? colors.push('rgba(15, 150, 200, 0.4)') : colors.push('rgba(150, 150, 150, 0.4)')
      cursor = cursor.plus({ hours: 1 })
      allCount += count
    }

    const element = document.getElementById('day_access_chart')
    if (!element) { return }
    this.drawAccessChart(element, labels, data, colors, allCount, 'dayChart_')
  }

  view() {
    return m('home_page', [
      m('#home_page_status'),
      m('.row', [
        m('.col-md-2', [
          m('.card.shadow.mb-4', [
            m('.card-header', m('h5', 'Быстрый доступ')),
            m('.list-group', [
              m('a.list-group-item.list-group-item-action', { href: '/employee/add', oncreate: m.route.link }, m('i.fas.fa-user.mr-2'), m('span', 'Добавить сотрудника')),
              m('a.list-group-item.list-group-item-action', { href: '/cards/add', oncreate: m.route.link }, m('i.far.fa-id-card.mr-2'), m('span', 'Добавить карту')),
              m('a.list-group-item.list-group-item-action', { href: '/skd/access_points', oncreate: m.route.link }, m('i.fas.fa-door-open.mr-2'), 'Точки прохода'),
              m('a.list-group-item.list-group-item-action', { href: '/skd/directories', oncreate: m.route.link }, m('i.fas.fa-book.mr-2'), 'Справочники'),
              m('a.list-group-item.list-group-item-action', { href: '/skd/auth_users', oncreate: m.route.link }, m('i.fas.fa-sign-in-alt.mr-2'), 'Профили входа'),
              m('a.list-group-item.list-group-item-action', { href: '/Manual.pdf', oncreate: m.route.link, onclick: event => { event.preventDefault(); this.onDownloadManual() } }, m('i.fas.fa-book-open.mr-2'), 'Руководство пользователя'),
              m('a.list-group-item.list-group-item-action', { href: '/login', oncreate: m.route.link }, m('i.fas.fa-sign-out-alt.mr-2'), 'Выход'),
            ])
          ]),
          m('canvas.shadow#qr_canvas.mb-2')
        ]),
        m('.col-md-10', [
          m('.row', [
            m('', { class: this.activeNotifications_.length ? 'col-md-6' : 'col-md-12' }, m('#failure_card')),
            m('', { class: this.failureDevs_.length ? 'col-md-6' : 'col-md-12' }, m('#notifications_card')),
          ]),
          m('.row', m('.col', this.createNotificationsAlerts())),
          m('.row', [
            m('.col-lg-6.mb-2', m('.card.shadow', [
              m('.card-header', [
                m('span.h4', 'Статистика проходов за неделю'),
                m('span.float-right', m('button.btn.btn-outline-dark', {
                  id: 'week_access_btn',
                  type: 'button',
                  onclick: this.onUpdateWeekAccess.bind(this)
                }, m('i.fas.fa-sync-alt')))
              ]),
              m('.card-body', m('#week_access_chart'))
            ])),
            m('.col-lg-6', m('.card.shadow', [
              m('.card-header', [
                m('span.h4', 'Статистика проходов за сутки'),
                m('span.float-right', m('button.btn.btn-outline-dark', {
                  id: 'day_access_btn',
                  type: 'button',
                  onclick: this.onUpdateDayAccess.bind(this)
                }, m('i.fas.fa-sync-alt')))
              ]),
              m('.card-body', m('#day_access_chart'))
            ])),
          ]), // row
        ]) // col
      ]) // row
    ])
  }
}
