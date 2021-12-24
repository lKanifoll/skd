import m from 'mithril'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import Status from '../status'
import ZonesSelect from './zones-select'
import StaffFilter from './staff-filter'
import TtExportConfigModel from '../../models/tt-export-config'
import StaffPropertyModel from '../../models/staff-property'
import DirectoryModel from '../../models/directory'
import CustomDialog from '../common/custom-dialog'
import Localized from '../../models/localiztion'

const localized = new Localized()
const PERIODS = [
  { id: 'prev_day', name: localized.globalPeriodPrevDay }, { id: 'day', name: localized.globalPeriodCurDay },
  { id: 'prev_week', name: localized.globalPeriodPrevWeek }, { id: 'week', name: localized.globalPeriodCurWeek },
  { id: 'prev_month', name: localized.globalPeriodPrevMounth }, { id: 'month', name: localized.globalPeriodCurMount }
]

export default class TtExport {
  constructor() {
    this.localized_ = new Localized()
    this.props_ = []
    this.dirs_ = []
    this.terras_ = []
    this.configs_ = []
    this.newConfig_ = new TtExportConfigModel()

    this.status_ = new Status()

    this.deleteDialog_ = {
      header: this.localized_.ttExportDeleteDialog,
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
    dsc = dsc || this.localized_.statusErrorLoadData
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
        this.onError(err, this.localized_.statusErrorSaveConfig)
      })
  }

  onDelete(config) {
    m.render(document.getElementById(`${config.uuid}_delete_btn`), m('.spinner-grow.spinner-grow-sm'))

    config.delete()
      .then(() => { this.configs_ = this.configs_.filter(item => item.uuid !== config.uuid) })
      .catch(err => {
        const element = document.getElementById(`${config.uuid}_delete_btn`)
        if (element) { m.render(element, m('i.fas.fa-trash-alt')) }
        this.onError(err, this.localized_.statusErrorDeleteConfig)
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
          m('.input-group-prepend', m('span.input-group-text', this.localized_.ttExportApiLinkLabel)),
          m('input.form-control', { value: `${window.location.protocol}//${window.location.host}/api/v1/tt_export/${config.uuid}`, readonly: true })
        ]),

        // Name
        m('.input-group.mb-2', [
          m('.input-group-prepend', m('span.input-group-text', this.localized_.ttExportNameConfigLabel)),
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
            m('option', { selected: config.format === 'CSV', value: 'CSV' }, this.localized_.exportFormatCSV),
            m('option', { selected: config.format === 'JSON', value: 'JSON' }, this.localized_.exportFormatJSON)
          ]),

          config.format === 'CSV'
            // Delimeter
            ? m('select.custom-select.mr-2.mb-1', {
              value: config.delimeter_,
              oninput: m.withAttr('value', value => { config.delimeter = value })
            }, [
              m('option', { value: ';', selected: config.delimeter === ';' }, this.localized_.exportDelimeterSemicolonValue),
              m('option', { value: ',', selected: config.delimeter === ',' }, this.localized_.exportDelimeterCommaValue),
              m('option', { value: '\t', selected: config.delimeter === '\t' }, this.localized_.exportDelimeterTabValue),
            ])
            : null,
        ]),

        m('h5.card-title', this.localized_.ttExportTitleSetEnterExit),

        // Select outer zones
        m('.mb-2', m(ZonesSelect, { items: config.unused_terras, selected_items: config.outer_zones, label: this.localized_.ttExportOutterTerra })),
        // Select inner zones
        m('.mb-4', m(ZonesSelect, { items: config.unused_terras, selected_items: config.inner_zones, label: this.localized_.ttExportInnerTerra })),

        // Staff filter
        m('h5.card-title', this.localized_.ttExportTitleStaffFilter),
        m(StaffFilter, {
          props: this.props_,
          dirs: this.dirs_,
          filter: config.staff_filter,
          on_error: this.onError.bind(this),
          on_change: filter => { config.staff_filter = filter }
        })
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
