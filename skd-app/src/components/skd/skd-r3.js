'use strict'
import m from 'mithril'
import BasicComponent from '../common/basic-component'
import R3IntegrationModel from '../../models/r3-integration'
import R3ConnectionModel from '../../models/r3-connection'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import SelectInput from '../common/controls/select-input'
import VpnMemberModel from '../../models/vpn-members'

export default class SkdR3 extends BasicComponent {
  constructor() {
    super()
    this.componentPath_ = '/skd/r3'
    this.componentName_ = 'skd_r3'
    this.integration_ = null
    this.saving_ = false
    this.points_ = []
    this.controllers_ = []
    this.newConn_ = new R3ConnectionModel()
  }

  oninit(vnode) {
    super.oninit(vnode)
    R3IntegrationModel.load()
      .then(int => {
        this.integration_ = int
        return AccessPointsFactory.loadAll()
      })
      .then(points => {
        this.points_ = points
        return VpnMemberModel.loadAll()
      })
      .then(res => {
        this.controllers_ = res.members.map(item => item.serial)
        // this.integration_.connections.forEach(conn => {
        //   if (this.controllers_.every(serial => conn.controller != serial)) {
        //     this.controllers_.push(conn.controller)
        //   }
        // })
      })
      .catch(this.onError.bind(this))
  }

  async onSave() {
    this.saving_ = true
    try {
      await R3IntegrationModel.save()
    } catch (err) {
      this.onError(err)
    }
    this.saving_ = false
  }

  createConnectionCard(conn) {
    return m('.card', [
      m('.card-header', conn.controller),
      m('.card-body', [

      ])
    ])
  }

  componentView() {
    return m('.container', [
      m('nav.navbar.navbar-expand-lg.navbar-light.bg-light.p-2.mb-3', [
        this.integration_ ?
        m('form.form-inline', { onsubmit: () => { event.preventDefault(); this.onSave() } }, [
          m('.mr-2', m(SelectInput, {
            model: this.integration_,
            model_prop: 'state',
            name: 'Состояние',
            options: [{ value: 'ACTIVE', name: 'Включена' }, { value: 'INACTIVE', name: 'Выключена' }]
          })),

          m('button.btn.btn-outline-dark', {
            type: 'submit',
            disable: this.saving_
          }, this.saving_ ? m('.spinner-grow.spinner-grow-sm') : 'Сохранить')
        ]):
        m('.text-center', m('.spinner-border'))
      ]), // navbar

      this.integration_ ?
        [
          this.integration_.connections.map(conn => this.createConnectionCard(conn)),
          this.createConnectionCard(this.newConn_)
        ]:
        null
    ])
  }
}
