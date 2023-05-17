import Chart from 'chart.js'
import { DateTime } from 'luxon'
import m from 'mithril'
import AccessEventModel from '../../models/access-event'
import VisitorModel from '../../models/visitor'

class VisitorStatistic {
  constructor() {
    this.visitorsStatusCount = {
      inner: 0,
      plannedToday: 0,
    }
    this.dateFormat = 'week'
    this.chart = null
  }

  async oncreate() {
    this.visitorsStatusCount.inner = (await VisitorModel.count({ status: 'ACTIVE:INNER' })).count
    this.visitorsStatusCount.plannedToday = (await VisitorModel.count({ status: 'WAITING' })).count
    this.drawStatisticChart(this.dateFormat)
  }

  onremove() {
    if (this.chart) {
      this.chart.destroy()
    }
  }

  async drawStatisticChart(format) {
    const duration = format === 'week' ? { days: 6 } : { month: 1 }
    let cursor = DateTime.local().minus(duration).startOf('day')
    const now = DateTime.local().endOf('day')
    const data = []
    const colors = []
    const labels = []
    const isWeek = format === 'week'
    const element = document.getElementById('bar-chart')
    let eventsCountAll = 0

    while (cursor < now) {
      const dayEnd = cursor.endOf('day')
      const count = await AccessEventModel.count(new Date(cursor.toMillis()), new Date(dayEnd.toMillis()), 'visitor')
      labels.push(isWeek ? cursor.weekdayLong : `${cursor.day} ${cursor.monthLong}`)
      data.push(count)
      eventsCountAll += count
      colors.push('rgba(198, 216, 249)')
      cursor = cursor.plus({ days: 1 })
    }

    if (this.chart) {
      this.chart.destroy()
    }

    m.render(element, null)
    m.render(element, m('canvas', {
      oncreate: vnode => {
        const ctx = vnode.dom.getContext('2d')
        this.chart = new Chart(ctx, {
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
              text: [`Всего проходов: ${eventsCountAll}`]
            },
            scales: { yAxes: [{ ticks: { min: 0, precision: 0 } }] },
            legend: { display: false }
          }
        })
      }
    }))
  }

  view() {
    return m('.row',
      m('.col-lg-6.mt-1', m('.card.shadow', [
        m('.card-header.d-flex.justify-content-between', [
          m('span.h4', 'Статистика проходов'),
          m('.d-flex', [
            m(`button.card-header__button.btn.m-1${this.dateFormat === 'week' ? '.card-header__button_selected' : ''}`, {
              onclick: async () => {
                const dateFormat = 'week'
                await this.drawStatisticChart(dateFormat)
                this.dateFormat = dateFormat
              }
            }, 'Неделя'),
            m(`button.card-header__button.btn.m-1${this.dateFormat === 'month' ? '.card-header__button_selected' : ''}`, {
              onclick: async () => {
                const dateFormat = 'month'
                await this.drawStatisticChart(dateFormat)
                this.dateFormat = dateFormat
              }
            }, 'Месяц'),
          ]),
          m('span.float-right', m('button.btn.btn-outline-dark', {
            id: 'week_access_btn',
            type: 'button',
            onclick: () => { this.drawStatisticChart(this.dateFormat) }
          }, m('i.fas.fa-sync-alt')))
        ]),

        m('.card-body', m('#bar-chart'))
      ])),

      m('.statistic-container.col-lg-6.mt-1', [
        m('.statistic-container__box.shadow  ', [
          m('.p-2.statistic-container__box__text.statistic-container__box__text_medium',
            'Посетителей на объекте'),
          m('.statistic-container__box__border'),
          m('.p-2.statistic-container__box__text.statistic-container__box__text_big_blue',
            this.visitorsStatusCount.inner),
        ]),
        m('.statistic-container__box.shadow.mt-1', [
          m('.p-2.statistic-container__box__text.statistic-container__box__text_medium',
            'Запланировано сегодня'),
          m('.statistic-container__box__border'),
          m('.p-2.statistic-container__box__text.statistic-container__box__text_big_blue',
            this.visitorsStatusCount.plannedToday),
        ])]))
  }
}

export default VisitorStatistic
