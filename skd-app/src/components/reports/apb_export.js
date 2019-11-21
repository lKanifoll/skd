'use strict'
import m from 'mithril'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import Status from '../status'
import ZonesSelect from './zones-select'
import StaffFilter from './staff-filter'
import genUuid from 'uuid/v1'

const PERIODS = [{ id: 'prev_day', name: 'За вчера' }, { id: 'day', name: 'За сегодня' },
                 { id: 'prev_week', name: 'За прошлую неделю' }, { id: 'week', name: 'За текущую неделю' },
                 { id: 'prev_month', name: 'За прошлый месяц' }, { id: 'month', name: 'За текущий месяц' }]

export default class ApbExport {
  constructor() {
    this.period_ = 'day'
    this.terras_ = []
    this.outer_ = []
    this.inner_ = []
    this.status_ = new Status()
    this.filterProps_ = []
    this.delimeter_ = ';'
  }

  oninit() {
    AccessPointsFactory.loadAll()
      .then(points => {
        points.forEach(point => point.tags.forEach(tag => {
          if (!this.terras_.find(terra => terra === tag)) { this.terras_.push(tag) }
        }))
        this.outerTerra_ = this.terras_.length ? this.terras_[0] : ''
      })
      .catch(this.onError.bind(this))
  }

  onError(err) {
    if (err.status === 401) { return m.route.set('/login', { redirect: '/reports/apb_export' }) }
    this.status_.error = `Ошибка при загрузке данных: ${err.message}`
  }

  oncreate() {
    m.mount(document.getElementById('apb_export_status'), this.status_)
  }

  onremove() {
    m.mount(document.getElementById('apb_export_status'), null)
  }

  view() {
    return m('apb_export', [
      m('#apb_export_status'),
      m('form.card.shadow', [
        m('.card-header.d-flex.align-items-center',[
          m('h4.flex-grow-1', 'Настройки экспрота'),
          m('button.btn.btn-outline-dark.mr-1', m('i.far.fa-save')),
          m('button.btn.btn-outline-danger', m('i.fas.fa-trash-alt'))
        ]),
        m('.card-body', [
          // Export config
          m('.form-inline.mb-2', [
            m('select.custom-select.mr-2.mb-1', {
              value: this.period_,
              onchange: m.withAttr('value', value => this.period_ = value)
            }, PERIODS.map(period => m('option', { key: period.id, value: period.id, selectd: this.period_ === period.id }, period.name))),

            m('select.custom-select.mr-2.mb-1', m('option', { selected: true }, 'Формат CSV')),

            // Delimeter
            m('select.custom-select.mr-2.mb-1', {
              value: this.delimeter_,
              oninput: m.withAttr('value', value => this.delimeter_ = value)
            }, [
              m('option', { value: ';', selected: this.delimeter_ === ';' }, 'Разделитель ";"'),
              m('option', { value: ',', selected: this.delimeter_ === ',' }, 'Разделитель ","'),
              m('option', { value: '\t', selected: this.delimeter_ === '\t' }, 'Разделитель табуляция'),
            ]),
          ]),

          m('h5.card-title', 'Определение входа/выхода'),

          // Select outer zones
          m('.mb-2', m(ZonesSelect, { items: this.terras_, selected_items: this.outer_, label: 'Внешние зоны' })),
          // Select inner zones
          m('.mb-4', m(ZonesSelect, { items: this.terras_, selected_items: this.inner_, label: 'Внутренниие зоны' })),

          // Staff filter
          m('h5.card-title', 'Фильтровать по персоналу'),
          m('.mb-4', m(StaffFilter, { on_error: this.onError.bind(this), on_change: (filter) => this.filterProps_ = filter })),

          m('.input-group.flex-grow-1.mb-1', [
            m('.input-group-prepend', m('span.input-group-text', 'Ссылка API')),
            m('input.form-control', { value: window.location.protocol + '//' + window.location.host + '/api/v1/apb_export/' + genUuid(), readonly: true })
          ])

        ]) // card-body
      ]) // form
    ]) // apb_export
  }
}
