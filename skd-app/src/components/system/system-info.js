'use strict'
import m from 'mithril'
import Chart from 'chart.js'
import InfoModel from '../../models/info'
import Status from '../status'

export default class Admin {
  constructor() {
    this.chart_ = null
    this.info_ = null
    this.status_ = new Status()
  }

  drawChart(info) {
    if (this.chart_) { this.chart_.destroy() }
    m.render(document.getElementById('load_chart'), m('canvas#canvas_area', {
      height: 100,
      oncreate: vnode => {
        const ctx = vnode.dom.getContext('2d')
        this.chart_ = new Chart(ctx, {
          type: 'horizontalBar',
          data: {
            datasets: [
              {
                label: 'CPU',
                data: [info.cpu_load],
                backgroundColor: [
                  'rgba(255, 100, 100, 0.3)',
                ],
                borderColor: [
                  'rgba(255, 100, 100, 1)',
                ],
                borderWidth: 1
              },
              {
                label: 'RAM',
                data: [info.memory_usage],
                backgroundColor: [
                  'rgba(100, 100, 255, 0.3)'
                ],
                borderColor: [
                  'rgba(100, 100, 255, 1)'
                ],
                borderWidth: 1
              }
            ]
          },
          options: {
            scales: {
              xAxes: [{
                ticks: {
                  suggestedMax: 100,
                  beginAtZero: true
                }
              }]
            }
          }
        })
      }
    }))
  }

  oncreate() {
    m.mount(document.getElementById('admin_info_status'), this.status_)
    this.update()
  }

  update() {
    const e = document.getElementById('load_chart')
    if (e) { m.render(e, null) }

    this.status_.clear()
    InfoModel.load()
      .then(info => {
        if (!this.info_) {
          this.info_ = info
          this.drawInfoCard()
        }
        this.info_ = info
        this.drawChart(info)
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Не удалось загрузить данные: ${err.message}`
      })
  }

  onremove() {
    if (this.chart_) {
      this.chart_.destroy()
    }
  }

  drawInfoCard() {
    if (!this.info_) { return }

    m.mount(document.getElementById('info_card_container'), {
      view: () => {
        return m('.card', [
          m('.card-header', [
            m('span.h5', 'О системе'),
            m('button.btn.btn-outline-dark.float-right', { onclick: () => this.update() }, m('i.fa.fa-refresh')),
          ]),
          m('.card-body',[
            m('table.table.table-striped', m('tbody', [
              m('tr', [
                m('th', { scope: 'row' }, 'Серийный номер'),
                m('td', this.info_.serial)
              ]),
              m('tr', [
                m('th', { scope: 'row' }, 'Версия прошивки'),
                m('td', this.info_.version.main)
              ]),
              m('tr', [
                m('th', { scope: 'row' }, 'Текущее время'),
                m('td', this.info_.current_date_time_string)
              ]),
              m('tr', [
                m('th', { scope: 'row' }, 'Описание CPU'),
                m('td', this.info_.cpu_description)
              ]),
              m('tr', [
                m('th', { scope: 'row' }, 'Всего RAM'),
                m('td', `${Math.floor(this.info_.memory_total/1024/1024)} Мб`)
              ]),
              m('tr', [
                m('th', { scope: 'row' }, 'Описание REST API'),
                m('td', m('a', {
                  href: '/api-docs/ui',
                  onclick: event => { event.preventDefault(); window.open('/api-docs/ui') }
                }, '/api-docs/ui'))
              ])
            ])),
            m('#load_chart'),
            ]
          ),
          m('.card-footer', m('button.btn.btn-link', { onclick: () => {
            const url = window.location.protocol + '//' + window.location.host + ':8000'
            window.open(url)
          } }, 'Настройка обработчика событий'))
        ])
      }
    })
  }

  view() {
    return m('admin', [
      m('#admin_info_status'),
      m('#info_card_container.mb-2'),
    ])
  }
}
