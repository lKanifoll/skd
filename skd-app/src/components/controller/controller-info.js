import m from 'mithril'
import { Duration } from 'luxon'
import Chart from 'chart.js'
import InfoModel from '../../models/info'
import CommandModel from '../../models/command'
import Status from '../status'

export default class ControllerInfo {
  constructor() {
    this.chart_ = null
    this.info_ = null
    this.status_ = new Status()
    this.diod_ = false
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
            labels: ['CPU', 'RAM', 'SD'],
            datasets: [{
              label: 'Используется, %',
              data: [info.cpu_load, info.memory_usage, info.disk_usage],
              backgroundColor: ['rgba(255, 100, 100, 0.3)', 'rgba(100, 100, 255, 0.3)', 'rgba(100, 255, 100, 0.3)'],
              borderColor: ['rgba(255, 100, 100, 1)', 'rgba(100, 100, 255, 1)', 'rgba(100, 255, 100, 1)'],
              borderWidth: 1
            }]
          },
          options: {
            scales: {
              xAxes: [{
                ticks: {
                  suggestedMax: 100,
                  beginAtZero: true
                }
              }]
            },
            legend: { display: false }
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
        if (err.status === 401) { m.route.set('/login', { redirect: 'info' }); return }
        this.status_.error = `Не удалось загрузить данные: ${err.message}`
      })
  }

  onremove() {
    if (this.chart_) {
      this.chart_.destroy()
    }
  }

  onTestFlash() {
    CommandModel.sendCommand(CommandModel.TEST_FLASH)
      .then(() => { this.diod_ = !this.diod_ })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: 'info' }); return }
        this.status_.error = `Не удалось отправить команду: ${err.message}`
      })
  }

  drawInfoCard() {
    if (!this.info_) { return }

    m.mount(document.getElementById('info_card_container'), {
      view: () => m('.col-11', [

        m('.d-flex.flex-column.flex-md-row.mb-2', [
          m('span.h1.flex-grow-1', 'Информация о системе'),
          m('.d-flex.align-items-center', [
            m(`button.btn.btn-outline-danger.mr-2${this.diod_ ? '.active' : ''}#flash_btn`, {
              'data-toggle': 'tooltip',
              'data-placement': 'bottom',
              title: 'Включить/выключить красный световой индикатор',
              onclick: () => this.onTestFlash()
            }, this.diod_ ? m('i.fas.fa-lightbulb') : m('i.far.fa-lightbulb')),
            m('button.btn.btn-outline-dark', {
              'data-toggle': 'tooltip',
              'data-placement': 'bottom',
              title: 'Обновить',
              onclick: () => this.update()
            }, m('i.fa.fa-sync-alt'))
          ]),
        ]),

        m('', [
          m('table.table.table-striped', m('tbody', [
            m('tr', [
              m('th', 'Серийный номер'),
              m('td', this.info_.serial)
            ]),
            m('tr', [
              m('th', 'Версия прошивки'),
              m('td', this.info_.version.main)
            ]),
            m('tr', [
              m('th', 'Лицензия'),
              m('td', this.info_.licence)
            ]),
            m('tr', [
              m('th', 'Текущее время'),
              m('td', this.info_.current_date_time_string)
            ]),
            m('tr', [
              m('th', 'Время работы'),
              m('td', Duration.fromMillis(this.info_.uptime * 1000).toFormat('d дней h часов m минут s секунд'))
            ]),
            m('tr', [
              m('th', 'Всего RAM'),
              m('td', `${Math.floor(this.info_.memory_total / 1024 / 1024)} Мб`)
            ]),
            m('tr', [
              m('th', 'Всего места на диске'),
              m('td', `${Math.floor(this.info_.disk_total / 1024 / 1024)} Мб`)
            ]),
            m('tr', [
              m('th', 'Описание REST API'),
              m('td', m('a', {
                href: '/api-docs/ui',
                onclick: event => { event.preventDefault(); window.open('/api-docs/ui') }
              }, '/api-docs/ui'))
            ]),
            m('tr', [
              m('th', 'Настройка обработчика событий'),
              m('td', m('a', {
                href: `${window.location.protocol}//${window.location.host}:8000`,
                onclick: event => {
                  event.preventDefault()
                  const url = `${window.location.protocol}//${window.location.host}:8000`
                  window.open(url)
                }
              }, ':8000'))
            ])
          ])),
          m('#load_chart'),
        ]),
        // m('', m('button.btn.btn-link', {
        //   onclick: () => {
        //     const url = `${window.location.protocol}//${window.location.host}:8000`
        //     window.open(url)
        //   }
        // }, 'Настройка обработчика событий'))
      ])
    })
  }

  view() {
    return m('admin', [
      m('#admin_info_status'),
      m('#info_card_container.mb-2'),
    ])
  }
}
