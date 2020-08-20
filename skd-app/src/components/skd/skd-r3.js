'use strict'
import m from 'mithril'
import BasicComponent from '../common/basic-component'
import R3IntegrationModel from '../../models/r3/r3-integration'
import R3ConnectionModel from '../../models/r3/r3-connection'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import TextInput from '../common/controls/text-input'
import FileInput from '../common/controls/file-input'
import SelectInput from '../common/controls/select-input'
import VpnMemberModel from '../../models/vpn-members'
import R3ZonesInput from './r3-zones-input'

const BAUD = [9600, 19200, 38400, 57600, 115200]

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
        this.controllers_.push(...res.members.map(item => item.serial))
        this.newConn_.controller = res.self

        // If deleted controllers have setups
        this.integration_.connections.forEach(conn => {
          if (this.controllers_.every(serial => conn.controller != serial)) {
            this.controllers_.push(conn.controller)
          }
        })

      })
      .catch(this.onError.bind(this))
  }

  async onSave() {
    this.saving_ = true
    try {
      await this.integration_.save()
    } catch (err) {
      this.onError(err)
    }
    this.saving_ = false
  }

  onAddConnection() {
    this.integration_.connections.push(this.newConn_)
    this.newConn_ = new R3ConnectionModel()
  }

  createConnectionCard(conn, idx) {
    return m('form.card.shadow.mb-3', { onsubmit: event => { event.preventDefault(); this.onAddConnection() } }, [
      m('.card-header.d-flex.justify-content-between.align-items-center', [
        conn.controller || m(''),
        this.newConn_ === conn ?
          m('button.btn.btn-outline-success', { type: 'submit' }, m('i.fas.fa-plus')) :
          m('button.btn.btn-outline-danger', { type: 'button', onclick: () => this.integration_.connections.splice(idx, 1) }, m('i.far.fa-trash-alt'))
      ]),
      m('.card-body', [
        m(SelectInput, {
          name: 'Контроллер',
          model: conn,
          model_prop: 'controller',
          options: this.controllers_.map(ctl => { return { value: ctl, name: ctl } }),
          css_class: 'mb-1'
        }),

        m(TextInput, {
          name: 'Адрес модуля МС-1',
          model: conn,
          model_prop: 'ms1_address',
          required: true,
          css_class: 'mb-1',
          min_length: 1
        }),

        m(SelectInput, {
          name: 'Скорость шины МС-1',
          model: conn,
          model_prop: 'ms1_baud_rate',
          options: BAUD.map(baud => { return { name: baud, value: baud } }),
          value_type: 'integer',
          css_class: 'mb-1',
        }),

        m(FileInput, {
          model: conn,
          model_prop: 'config_file',
          css_class: 'mb-4',
          name: 'Файл конфиграции МС-1'
        }),

        m(R3ZonesInput, { zones: conn.zones, points: this.points_ })
      ])
    ])
  }

  componentView() {
    return m('.container', [
      m('nav.navbar.navbar-expand-lg.navbar-light.bg-light.p-3.mb-3.shadow', [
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
        m('.d-flex.flex-grow-1.justify-content-center', m('.spinner-border'))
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
