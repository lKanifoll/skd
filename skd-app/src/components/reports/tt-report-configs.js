'use strict'
import m from 'mithril'
import StaffPropertyModel from '../../models/staff-property'
import DirectoryModel from '../../models/directory'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import TtReportConfigModel from '../../models/tt-report-config'
import TtReportConfigCard from './tt-report-config-card'
import Status from '../status'

export default class TtReportTemplates {
  constructor() {
    this.configs_ = []
    this.newConfig_ = new TtReportConfigModel()
    this.terras_ = []
    this.status_ = new Status()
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
        return TtReportConfigModel.loadAll()
      })
      .then(configs => {
        this.configs_ = configs
        this.configs_.forEach(config => this.updateUnusedTerras(config))
        this.newConfig_.unused_terras = this.terras_.splice(0)
      })
      .catch(this.onError.bind(this))
  }

  oncreate() {
    m.mount(document.getElementById('tt_report_configs_status'), this.status_)
  }

  updateUnusedTerras(config) {
    config.unused_terras = this.terras_.filter(terra => !config.inner_zones.some(item => item === terra) && !config.outer_zones.some(item => item === terra))
  }

  onError(err) {
    if (err.status === 401) { return m.route.set('/login', { redirect: '/reports/tt_report_configs' }) }
    this.status_.error = `Ошибка во время загрузки данных: ${err.message}`
  }

  onCreated() {
    this.configs_.push(this.newConfig_)
    this.newConfig_ = new TtReportConfigModel()
    this.newConfig_.unused_terras = this.terras_.slice(0)
  }

  view() {
    return m('tt_report_configs', [
      m('#tt_report_configs_status'),
      m('.row', [
        this.configs_.map(config => m('.col-6.mb-4', m(TtReportConfigCard, {
          config,
          dirs: this.dirs_,
          terras: this.terras_,
          staff_props: this.props_,
          on_deleted: () => this.configs_ = this.configs_.filter(item => item.uuid !== config.uuid)
        }))),
        m('.col-6.mb-4', m(TtReportConfigCard, {
          config: this.newConfig_,
          create_form: true,
          dirs: this.dirs_,
          terras: this.terras_,
          staff_props: this.props_,
          on_created: this.onCreated.bind(this)
        }))
      ])

    ]) // tt_report_configs
  }
}
