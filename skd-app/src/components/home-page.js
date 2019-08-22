'use strict'
import m from 'mithril'
import Chart from 'chart.js'
import { DateTime } from 'luxon'
import Status from './status'
import AccessPointsFactory from '../models/access-point/access-points-factory'
import AccessEventModel from '../models/access-event'
import DeviceModel from '../models/device'
import EventsCarousel from './events-carousel'
import AuthService from '../services/auth'

export default class HomePage {
  constructor() {
    this.status_ = new Status()
    this.pointsChart_ = null
    this.accessChart_ = null
    this.failureSubs_ = []
  }

  oninit() {
    if (AuthService.role === 'user') {
      m.route.set('/journal')
    }
  }

  oncreate() {
    m.mount(document.getElementById('home_page_status'), this.status_)

    AccessPointsFactory.loadAll()
      .then(points => {
        if (points.length) { this.createPointsChart(points) }
        return AccessEventModel.find(new Date(DateTime.local().minus({ months: 1 }).startOf('day').toMillis()))
      })
      .then(events => {
        if (events.length) {
          this.createAccessChart(events)
          this.createLastAccess(events)
        }
        if (AuthService.role === 'admin') {
          return DeviceModel.loadAll()
        } else {
          return []
        }
      })
      .then(devices => {
        this.failureSubs_ = []
        devices.forEach(device => {
          device.subdevices.forEach(sub => {
            if (sub.error_status) { this.failureSubs_.push(sub) }
          })
        })

        if (this.failureSubs_.length) { this.createFailureCard() }
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login') }
        this.status_.error = `Ошибка при загрузке данных ${err.message}`
      })
  }

  onremove() {
    if (this.pointsChart_) {
      this.pointsChart_.destroy()
      this.pointsChart_ = null
    }
    if (this.accessChart_) {
      this.accessChart_.destroy()
      this.accessChart_ = null
    }
  }

  createFailureCard() {
    const element = document.getElementById('failure_card')
    if (!element) { return }

    m.render(element, m('.card.shadow.mb-3', [
      m('.card-header', m('h4', 'Отказы оборудования')),
      m('.card-body', [
        m('table.table.table-hover', [
          m('thead', m('tr', [
            m('th', { scope: 'col' }, '#'),
            m('th', { scope: 'col' }, 'Устройство'),
            m('th', { scope: 'col' }, 'Периферия'),
            m('th', { scope: 'col' }, 'Статус ошибки')
          ])),
          m('tbody', [
            this.failureSubs_.map((sub, idx) => {
              return m('tr', [
                m('th', { scope: 'row' }, idx + 1),
                m('td', m('a', { href: '/skd/device_list', oncreate: m.route.link }, sub.device.name)),
                m('td', sub.name),
                m('td.text-danger', sub.error_status)
              ])
            })
          ]) // tbody
        ]) // table
      ]) // card-body
    ]))
  }

  createPointsChart(points) {
    const element = document.getElementById('access_points_chart')
    if (!element) { return }

    m.render(element, m('canvas', {
      oncreate: vnode => {
        const ctx = vnode.dom.getContext('2d')
        const types = {}
        points.forEach(point => {
          let count = types[point.human_type]
          if (!count) { types[point.human_type] = 1 }
          else { types[point.human_type] = ++count }
        })

        this.pointsChart_ = new Chart(ctx, {
          type: 'doughnut',
          data: {
            labels: Object.keys(types),
            datasets: [{
              data: Object.keys(types).map(key => types[key]),
              backgroundColor: ['rgba(255, 0, 0, 0.4)', 'rgba(0, 255, 0, 0.4)', 'rgba(0, 0, 255, 0.4)']
            }],
          },
          options: {
            title: {
              display: true,
              fontSize: 16,
              position: 'bottom',
              text: 'Всего точек прохода: ' + points.length
            }
          }
        }) // chart
      }
    }))
  }

  createLastAccess(events) {
    const element = document.getElementById('last_access')
    if (!element) { return }

    const access = []
    for (let i = 0; access.length < 5 && i < events.length; ++i) {
      if (events[i].event_class === 'Запрос') { continue }
      access.push(events[i])
    }

    m.mount(element, { view: () => { return m(EventsCarousel, { events: access }) } })
  }

  createAccessChart(events) {
    const element = document.getElementById('access_events_chart')
    if (!element) { return }

    m.render(element, m('canvas', {
      oncreate: vnode => {
        const ctx = vnode.dom.getContext('2d')
        const types = { 'Запрещено': 0, 'Разрешено': 0 }
        events.forEach(event => {
          let count = types[event.event_class]
          if (!count) { types[event.event_class] = 1 }
          else { types[event.event_class] = ++count }
        })
        delete types['Запрос']

        const keys = Object.keys(types)
        let timeStr = ''
        const now = DateTime.local().toFormat('dd.MM.yyyy HH:mm')
        if (events.length) {
          timeStr = DateTime.fromMillis(events[events.length - 1].timestamp).toFormat('dd.MM.yyyy HH:mm')
          timeStr += ' - ' + now
        } else {
          timeStr = DateTime.local().minus({ months: 1 }).startOf('day').toFormat('dd.MM.yyyy HH:mm')
          timeStr += ' - ' + now
        }

        this.accessChart_ = new Chart(ctx, {
          type: 'doughnut',
          data: {
            labels: keys,
            datasets: [{
              data: keys.map(key => types[key]),
              backgroundColor: ['rgba(255, 0, 0, 0.4)', 'rgba(0, 255, 0, 0.4)', 'rgba(0, 0, 255, 0.4)']
            }]
          },
          options: {
            title: {
              display: true,
              fontSize: 16,
              position: 'bottom',
              text: [timeStr, 'всего проходов: ' + types['Запрещено'] + types['Разрешено']]
            }
          }
        })
      }
    }))
  }

  view() {
    return m('home_page', [
      m('#home_page_status'),
      m('.row', [
        m('.col-md-2', [
          m('.card.shadow', [
            m('.card-header', m('h5', 'Быстрый доступ')),
            m('.list-group', [
              m('a.list-group-item.list-group-item-action', { href: '/staff/add', oncreate: m.route.link }, m('i.fa.fa-user.mr-2'), m('span', 'Добавить сотрудника')),
              m('a.list-group-item.list-group-item-action', { href: '/skd/dictionaries', oncreate: m.route.link }, m('i.fa.fa-book.mr-2'), 'Справочники'),
              m('a.list-group-item.list-group-item-action', { href: '/admin/schedules', oncreate: m.route.link }, m('i.fa.fa-calendar.mr-2'), 'Расписания'),
              m('a.list-group-item.list-group-item-action', { href: '/skd/auth_users', oncreate: m.route.link }, m('i.fa.fa-sign-in.mr-2'), 'Профили входа'),
            ])
          ])
        ]),
        m('.col-md-10', [
          m('#failure_card'),
          m('.card.mb-3', [
            m('.card-header', m('h4', 'Последние проходы')),
            m('#last_access'),
          ]),
          m('.row', [
            m('.col-md-6', m('.card.shadow', [
              m('.card-header', m('h4', 'Статистика проходов')),
              m('.card-body', m('#access_events_chart'))
            ])),
            m('.col-md-6', m('.card.shadow', [
              m('.card-header', m('h4', 'Точки прохода')),
              m('.card-body', m('#access_points_chart'))
            ])),
          ]), // row
        ]) // col
      ]) // row
    ])
  }
}
