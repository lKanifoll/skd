'use strict'
import m from 'mithril'
import Chart from 'chart.js'

export default class Admin {
  constructor() {
    this.chart_ = null
  }

  drawChart(info) {
    if (this.chart_) { this.chart_.destroy() }
    m.render(document.getElementById('load_chart'), m('canvas#canvas_area', {
      oncreate: vnode => {
        const ctx = vnode.dom.getContext('2d')
        this.chart_ = new Chart(ctx, {
          type: 'bar',
          data: {
            labels: ['CPU', 'RAM'],
            datasets: [{
              label: 'Текущая загрузка',
              data: [info.cpu_load, info.memory_usage],
              backgroundColor: [
                'rgba(255, 100, 100, 0.3)',
                'rgba(100, 100, 255, 0.3)'
              ],
              borderColor: [
                'rgba(255, 100, 100, 1)',
                'rgba(100, 100, 255, 1)'
              ],
              borderWidth: 1
            }]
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
    m.render(document.getElementById('load_chart'), null)
    m.request({
      method: 'GET',
      url: '/api/v1/info'
    })
    .then(info => {
      this.drawChart(info)
    })
  }

  onremove() {
    if (this.chart_) {
      this.chart_.destroy()
    }
  }

  view() {
    return m('admin', [
      m('h3.text-center', 'Администрирование'),
      m('button.btn.btn-outline-primary', { onclick: () => this.update() }, 'Обновить'),
      m('#load_chart'),
      m('button.btn.btn-link', { onclick: () => { window.location.port = 8000 } }, 'Настройка обработчика событий'),
    ])
  }
}
