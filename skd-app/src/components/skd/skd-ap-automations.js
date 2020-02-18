import m from 'mithril'
import Status from '../status'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import AccessPointsAutomationModel from '../../models/access-points-automation'

export default class SkdApAutomation {
  constructor() {
    this.status_ = new Status()
    this.mPoints_ = {}
    this.loading_ = false
    this.autos_ = []
    this.newAuto_ = new AccessPointsAutomationModel()
  }

  oncreate() {
    m.mount(document.getElementById('skd_ap_automation_status', this.status_))

    this.loading_ = true
    AccessPointsFactory.loadAll()
      .then(points => {
        points.forEach(point => this.mPoints_[point.uuid] = point.name)
        return AccessPointsAutomationModel.loadAll()
      })
      .then(autos => {
        this.autos_ = autos
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/skd/access_points_automations' }) }
        this.status_.error = `Ошибка при загрузке данных: ${err.message}`
        this.loading_ = false
      })
  }

  crateAutoCard(auto) {
    return m('.card.shadow', [
      m('.card-header.d-flex.justify-content-end', [
        auto === this.newAuto_ ?
          m('button.btn.btn-outline-success', m('i.fas.fa-plus')) :
          [
            m('button.btn.btn-outline-dark', m('i.far.fa-save')),
            m('button.btn.btn-outline-danger', { type: 'button' }, m('i.fas.fa-trash-alt'))
          ]
      ]), // card-header
      m('.card-body', [

        // Sensor type
        m('.input-group', [
          m('.input-group-prepend', m('span.input-group-text', 'Тип датчика')),
          m('select.custom-select', {
            value: auto.sensor_type,
            onchange: m.withAttr('value', value => auto.sensor_type = value)
          }, [
            m('option', { value: 'NC', selected: auto.sensor_type === 'NC' || !auto.sensor_type }, 'Нормально замкнутый'),
            m('option', { value: 'NO', selected: auto.sensor_type === 'NO' }, 'Нормально разомкнутый')
          ])
        ])

      ]) // card-body
    ]) // card
  }

  view() {
    return m('skd_ap_automation', [
      m('#skd_ap_automation_status'),
      this.loading_ ? m('.d-flex.align-items-center', m('.spinner-border.spinner-border-lg')) : null,
      m('.row', [
        this.autos_.map(auto => m('.col-md-4', this.crateAutoCard(auto))),
        m('.col-md-4', this.crateAutoCard(this.newAuto_))
      ])
    ])
  }
}
