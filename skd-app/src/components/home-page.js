'use strict'
import m from 'mithril'
import Chart from 'chart.js'
import { DateTime } from 'luxon'
import Status from './status'
import AccessPointsFactory from '../models/access-point/access-points-factory'
import AccessEventModel from '../models/access-event'
import DeviceModel from '../models/device'

export default class HomePage {
  constructor() {
    this.status_ = new Status()
    this.pointsChart_ = null
    this.accessChart_ = null
  }

  oncreate() {
    m.mount(document.getElementById('home_page_status'), this.status_)

    AccessPointsFactory.loadAll()
      .then(points => {
        this.createPointsChart(points)
        return AccessEventModel.find(new Date(DateTime.local().startOf('month').toMillis()))
      })
      .then(events => {
        this.createAccessChart(events)
        // return DeviceModel.loadAll()
      })
      // .then(devices => {
      //   // devices.forEach(device => {
      //   // })
      // })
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
        })
      }
    }))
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

        this.accessChart_ = new Chart(ctx, {
          type: 'doughnut',
          data: {
            labels: Object.keys(types),
            datasets: [{
              data: Object.keys(types).map(key => types[key]),
              backgroundColor: ['rgba(255, 0, 0, 0.4)', 'rgba(0, 255, 0, 0.4)', 'rgba(0, 0, 255, 0.4)']
            }]
          }
        })
      }
    }))
  }

  view() {
    return m('home_page', [
      m('#home_page_status'),
      m('#failure_card'),
      m('.row', [
        m('.col-md-6', m('.card.shadow', [
          m('.card-header', m('h4', 'Проходы')),
          m('.card-body', m('#access_events_chart'))
        ])),
        m('.col-md-6', m('.card.shadow', [
          m('.card-header', m('h4', 'Типы точек прохода')),
          m('.card-body', m('#access_points_chart'))
        ])),
      ]) // row
    ])
  }
}
