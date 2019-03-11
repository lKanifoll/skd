'use strict'
import m from 'mithril'
import Chart from 'chart.js'

export default class Admin {
  constructor() {
    this.chart_ = null
    this.info_ = null
  }

  drawChart(info) {
    if (this.chart_) { this.chart_.destroy() }
    m.render(document.getElementById('load_chart'), m('canvas#canvas_area', {
      oncreate: vnode => {
        const ctx = vnode.dom.getContext('2d')
        this.chart_ = new Chart(ctx, {
          type: 'bar',
          data: {
            labels: ['Текущая загрузка'],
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
              yAxes: [{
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
    this.update()
  }

  update() {
    const e = document.getElementById('load_chart')
    if (e) { m.render(e, null) }

    m.request({
      method: 'GET',
      url: '/api/v1/info'
    })
    .then(info => {
      if (!this.info_) {
        this.info_ = info
        this.drawInfoCard()
      }
      this.info_ = info
      this.drawChart(info)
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
            m('span.h5', 'Система'),
            m('button.btn.btn-outline-primary.float-right', { onclick: () => this.update() }, 'Обновить'),
          ]),
          m('.card-body',[
            m('table.table.table-striped', m('tbody', [
              m('tr', [
                m('th', { scope: 'row' }, 'Серийный номер'),
                m('td', this.info_.serial)
              ]),
              m('tr', [
                m('th', 'Текущее время'),
                m('td', new Date(this.info_.current_time).toLocaleString())
              ]),
              m('tr', [
                m('th', 'Описание CPU'),
                m('td', this.info_.cpu_description)
              ]),
              m('tr', [
                m('th', 'Всего RAM'),
                m('td', `${Math.floor(this.info_.memory_total/1024/1024)} Мб`)
              ]),
              m('tr', [
                m('th', 'Описание REST API'),
                m('td', m('button.btn.btn-link', { onclick: () => { window.location.assign('/api-docs/ui') } }, '/api-docs/ui'))
              ])
            ])),
            m('#load_chart'),
            ]
          ),
          m('.card-footer', m('button.btn.btn-link', { onclick: () => { window.location.port = 8000 } }, 'Настройка обработчика событий'))
        ])
      }
    })
  }

  view() {
    return m('admin', [
      m('#info_card_container.mb-2'),
    ])
  }
}
