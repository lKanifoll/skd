import m from 'mithril'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import Status from '../status'
import ZonesSelect from './zones-select'
import StaffFilter from './staff-filter'
import TtExportConfigModel from '../../models/tt-export-config'
import StaffPropertyModel from '../../models/staff-property'
import DirectoryModel from '../../models/directory'
import CustomDialog from '../common/custom-dialog'
import SelectInput from '../common/controls/select-input'

const PERIODS = [
  { id: 'prev_day', name: 'За вчера' }, { id: 'day', name: 'За сегодня' },
  { id: 'prev_week', name: 'За прошлую неделю' }, { id: 'week', name: 'За текущую неделю' },
  { id: 'prev_month', name: 'За прошлый месяц' }, { id: 'month', name: 'За текущий месяц' }
]

export default class TtExport {
  constructor() {
    this.props_ = []
    this.dirs_ = []
    this.terras_ = []
    this.configs_ = []
    this.newConfig_ = new TtExportConfigModel()

    this.status_ = new Status()

    this.deleteDialog_ = {
      header: 'Вы действительно хотите удалить настройку "#####"?',
      body: null
    }
  }

  oninit() {
    StaffPropertyModel.loadAll()
      .then(props => {
        this.props_ = props.filter(prop => prop.type === 'directory_entry')
        return DirectoryModel.loadAll()
      })
      .then(dirs => {
        this.dirs_ = dirs
        return AccessPointsFactory.loadAll()
      })
      .then(points => {
        points.forEach(point => point.tags.forEach(tag => {
          if (!this.terras_.find(terra => terra === tag)) { this.terras_.push(tag) }
        }))
        return TtExportConfigModel.loadAll()
      })
      .then(configs => {
        this.configs_ = configs
        this.configs_.forEach(config => this.updateUnusedTerras(config))
        this.newConfig_.unused_terras = this.terras_.splice(0)
      })
      .catch(this.onError.bind(this))
  }

  onError(err, dsc) {
    dsc = dsc || 'Ошибка при загрузке данных'
    if (err.status === 401) { m.route.set('/login', { redirect: '/reports/tt_export' }); return }
    this.status_.error = `${dsc}: ${err.message}`
  }

  oncreate() {
    m.mount(document.getElementById('time_tracking_export_status'), this.status_)
  }

  onremove() {
    m.mount(document.getElementById('time_tracking_export_status'), null)
  }

  updateUnusedTerras(config) {
    config.unused_terras = this.terras_.filter(terra => !config.inner_zones.some(item => item === terra) && !config.outer_zones.some(item => item === terra))
  }

  onCreateNew() {
    this.newConfig_.create()
      .then(() => {
        this.configs_.push(this.newConfig_)
        this.newConfig_ = new TtExportConfigModel()
        this.newConfig_.unused_terras = this.terras_.splice(0)
      })
      .catch(this.onError.bind(this))
  }

  onSave(config) {
    m.render(document.getElementById(`${config.uuid}_save_btn`), m('.spinner-grow.spinner-grow-sm'))

    config.save()
      .then(() => {
        const element = document.getElementById(`${config.uuid}_save_btn`)
        if (element) { m.render(element, m('i.far.fa-save')) }
      })
      .catch(err => {
        const element = document.getElementById(`${config.uuid}_save_btn`)
        if (element) { m.render(element, m('i.far.fa-save')) }
        this.onError(err, 'Ошибка при сохранении конфигурации')
      })
  }

  onDelete(config) {
    m.render(document.getElementById(`${config.uuid}_delete_btn`), m('.spinner-grow.spinner-grow-sm'))

    config.delete()
      .then(() => { this.configs_ = this.configs_.filter(item => item.uuid !== config.uuid) })
      .catch(err => {
        const element = document.getElementById(`${config.uuid}_delete_btn`)
        if (element) { m.render(element, m('i.fas.fa-trash-alt')) }
        this.onError(err, 'Ошибка при удалении конфигурации')
      })
  }

  async showDeleteDialog(config) {
    this.deleteDialog_.body = m(
      CustomDialog,
      {
        header: this.deleteDialog_.header.replace('#####', config.name),
        confirmCb: async () => {
          await this.onDelete(config)
          this.deleteDialog_.body = null
        },
        cancelCb: () => { this.deleteDialog_.body = null; m.redraw() }
      }
    )
  }

  createConfigCard(config) {
    const isNew = config.uuid === this.newConfig_.uuid

    return m('form.card.shadow', { onsubmit: e => { e.preventDefault(); if (isNew) { this.onCreateNew() } else { this.onSave(config) } } }, [
      m('.card-header.d-flex.align-items-center', [
        m('h4.flex-grow-1', config.name),
        isNew ? [
          m('button.btn.btn-outline-success', { id: `${config.uuid}_create_btn`, type: 'submit' }, m('i.fas.fa-plus'))
        ] : [
          m('button.btn.btn-outline-dark.mr-1', { id: `${config.uuid}_save_btn`, type: 'submit' }, m('i.far.fa-save')),
          m('button.btn.btn-outline-danger', { id: `${config.uuid}_delete_btn`, type: 'button', onclick: this.showDeleteDialog.bind(this, config) }, m('i.fas.fa-trash-alt'))
        ]
      ]),
      m('.card-body', [
        // Link
        m('.input-group.flex-grow-1.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Ссылка API')),
          m('input.form-control', { value: `${window.location.protocol}//${window.location.host}/api/v1/tt_export/${config.uuid}`, readonly: true })
        ]),

        // Name
        m('.input-group.mb-2', [
          m('.input-group-prepend', m('span.input-group-text', 'Имя')),
          m('input.form-control', {
            type: 'text',
            value: config.name,
            oninput: m.withAttr('value', value => { config.name = value })
          }, '')
        ]),

        // Export config
        m('.form-inline.mb-2', [
          m('select.custom-select.mr-2.mb-1', {
            value: config.period,
            onchange: m.withAttr('value', value => { config.period = value })
          }, PERIODS.map(period => m('option', { key: period.id, value: period.id, selectd: config.period === period.id }, period.name))),

          m('select.custom-select.mr-2.mb-1', {
            value: config.format,
            onchange: m.withAttr('value', value => { config.format = value })
          }, [
            m('option', { selected: config.format === 'CSV', value: 'CSV' }, 'Формат CSV'),
            m('option', { selected: config.format === 'JSON', value: 'JSON' }, 'Формат JSON')
          ]),

          config.format === 'CSV'
            // Delimeter
            ? m('select.custom-select.mr-2.mb-1', {
              value: config.delimeter_,
              oninput: m.withAttr('value', value => { config.delimeter = value })
            }, [
              m('option', { value: ';', selected: config.delimeter === ';' }, 'Разделитель ";"'),
              m('option', { value: ',', selected: config.delimeter === ',' }, 'Разделитель ","'),
              m('option', { value: '\t', selected: config.delimeter === '\t' }, 'Разделитель табуляция'),
            ])
            : null,
        ]),

        m('h5.card-title', ['Определение входа/выхода',
          config.outer_zones.length !== 0 || config.inner_zones.length !== 0 ? m('button.btn.btn-light.mb-1.ml-1', {
            type: 'button',
            title: 'Поменять местами зоны',
            onclick: () => {
              const tempOut = config.outer_zones.slice()
              const tempIn = config.inner_zones.slice()
              config.outer_zones.splice(0, config.outer_zones.length)
              config.outer_zones.push(...tempIn)
              config.inner_zones.splice(0, config.inner_zones.length)
              config.inner_zones.push(...tempOut)
            }
          }, m('i.fas.fa-exchange-alt')) : null]),

        // Select outer zones
        m('.mb-2', m(ZonesSelect, { items: config.unused_terras, selected_items: config.outer_zones, label: 'Внешние зоны' })),
        // Select inner zones
        m('.mb-4', m(ZonesSelect, { items: config.unused_terras, selected_items: config.inner_zones, label: 'Внутренние зоны' })),

        // Staff filter
        m('h5.card-title', 'Фильтровать по персоналу'),
        m(StaffFilter, {
          props: this.props_,
          dirs: this.dirs_,
          filter: config.staff_filter,
          on_error: this.onError.bind(this),
          on_change: filter => { config.staff_filter = filter }
        }),

        m('.row-xl-3.mt-3', [
          m(SelectInput, {
            name: 'Доп. поле',
            model: config,
            model_prop: 'additional_field',
            onchange: (_, value) => {
              config.additional_field = value
            },
            options: [{ value: '', name: 'Без доп. поля' }].concat(
              this.props_.map(prop_item => ({
                value: prop_item.name,
                name: prop_item.display_name
              }))
            ),
          }),
        ]),
      ]) // card-body
    ]) // form
  }

  view() {
    return m('tt_export', [
      m('#time_tracking_export_status'),
      m('.row', [
        this.configs_.map(config => m('.col-lg-6.mb-4', { key: config.uuid }, this.createConfigCard(config))),
        m('.col-lg-6', this.createConfigCard(this.newConfig_))
      ]),

      this.deleteDialog_.body
    ]) // tt_export
  }
}
