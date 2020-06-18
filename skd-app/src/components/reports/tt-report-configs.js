'use strict'
import m from 'mithril'
import StaffPropertyModel from '../../models/staff-property'
import DirectoryModel from '../../models/directory'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import TtReportConfigModel from '../../models/tt-report-config'
import TtReportConfigCard from './tt-report-config-card'

export default class TtReportTemplates {
  constructor() {
    this.configs_ = []
    this.newConfig_ = new TtReportConfigModel()
    this.terras_ = []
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

  updateUnusedTerras(config) {
    config.unused_terras = this.terras_.filter(terra => !config.inner_zones.some(item => item === terra) && !config.outer_zones.some(item => item === terra))
  }

  onError() {

  }

  view() {
    return m('tt_report_template', [
      m('.row', [
        this.configs_.map(config => m('.col-6.mb-4', m(TtReportConfigCard, { config, dirs: this.dirs_, terras: this.terras_, staff_props: this.props_ }))),
        m('.col-6.mb-4', m(TtReportConfigCard, { config: this.newConfig_, create_form: true, dirs: this.dirs_, terras: this.terras_, staff_props: this.props_ }))
      ])

    ])
  }
}
