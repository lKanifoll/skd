import m from 'mithril'
import { Duration } from 'luxon'
import Chart from 'chart.js'
import InfoModel from '../../models/info'
import CommandModel from '../../models/command'
import Status from '../status'
import Localized from '../../models/localiztion'

export default class ControllerInfo {
  constructor() {
    this.localized_ = new Localized()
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
              label: this.localized_.infoUseResource,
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
        this.status_.error = `${this.localized_.backupErrorLoadData}: ${err.message}`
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
        this.status_.error = `${this.localized_.infoErrorSendCommand}: ${err.message}`
      })
  }

  drawInfoCard() {
    if (!this.info_) { return }

    m.mount(document.getElementById('info_card_container'), {
      view: () => m('.col-11', [

        m('.d-flex.flex-column.flex-md-row.pb-2.mb-2', [
          m('span.h1.flex-grow-1', this.localized_.infoTitleSystem),
          m('.d-flex.align-items-center', [
            m(`button.btn.btn-outline-danger.mr-2${this.diod_ ? '.active' : ''}#flash_btn`, {
              'data-toggle': 'tooltip',
              'data-placement': 'bottom',
              title: this.localized_.infoToggleLedTooltip,
              onclick: () => this.onTestFlash()
            }, this.diod_ ? m('i.fas.fa-lightbulb') : m('i.far.fa-lightbulb')),
            m('button.btn.btn-outline-dark', {
              'data-toggle': 'tooltip',
              'data-placement': 'bottom',
              title: this.localized_.infoButtonUpdate,
              onclick: () => this.update()
            }, m('i.fa.fa-sync-alt'))
          ]),
        ]),

        m('', [
          m('table.table.table-striped', m('tbody', [
            m('tr', [
              m('th', this.localized_.infoTableSerial),
              m('td', this.info_.serial)
            ]),
            m('tr', [
              m('th', this.localized_.infoTableVersion),
              m('td', this.info_.version.main)
            ]),
            m('tr', [
              m('th', this.localized_.infoTableLicence),
              m('td', this.info_.licence)
            ]),
            m('tr', [
              m('th', this.localized_.infoTableCurrentDateTime),
              m('td', this.info_.current_date_time_string)
            ]),
            m('tr', [
              m('th', this.localized_.infoTableUptime),
              m('td', Duration.fromMillis(this.info_.uptime * 1000).toFormat("d 'days' h 'hours' m 'minutes' s 'seconds'"))
            ]),
            m('tr', [
              m('th', this.localized_.infoTableRam),
              m('td', `${Math.floor(this.info_.memory_total / 1024 / 1024)} Mbyte`)
            ]),
            m('tr', [
              m('th', this.localized_.infoTableDisk),
              m('td', `${Math.floor(this.info_.disk_total / 1024 / 1024)} Mbyte`)
            ]),
            m('tr', [
              m('th', this.localized_.infoTableApiLink),
              m('td', m('a', {
                href: '/api-docs/ui',
                onclick: event => { event.preventDefault(); window.open('/api-docs/ui') }
              }, '/api-docs/ui'))
            ]),
            m('tr', [
              m('th', this.localized_.infoTableSettingLink),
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
      ])
    })
  }

  view() {
    return m('admin', [
      m('#admin_info_status'),
      m('#info_card_container.row.mb-2'),
    ])
  }
}
