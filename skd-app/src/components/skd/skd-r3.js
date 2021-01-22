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
import R3ConfigModel from '../../models/r3/r3-config'

const BAUDS = [9600, 19200, 38400, 57600, 115200]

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
    this.configsMap_ = new Map()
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
          if (this.controllers_.every(serial => conn.controller !== serial)) {
            this.controllers_.push(conn.controller)
          }
        })
        return R3ConfigModel.load()
      })
      .then(configs => {
        this.configsMap_.clear()
        configs.forEach(config => this.configsMap_.set(config.controller, config))

        this.integration_.connections.forEach(conn => {
          const config = this.configsMap_.get(conn.controller)
          if (config) { conn.config_file = { name: 'Файл загружен' }; conn.config = config }
        })
      })
      .catch(this.onError.bind(this))
  }

  async onSave() {
    this.saving_ = true
    try {
      const configs = []
      this.integration_.connections.forEach(conn => {
        if (conn.config) { configs.push(conn.config) }
      })
      await R3ConfigModel.save(configs)
      await this.integration_.save()
    } catch (err) {
      if (err.status === 400) { this.status_.error = 'Неверный формат файла конфигурации' } else { this.onError(err) }
    }
    this.saving_ = false
  }

  onAddConnection() {
    this.integration_.connections.push(this.newConn_)
    this.newConn_ = new R3ConnectionModel()
  }

  loadConfigFile(conn) {
    if (!conn.config_file) { return }

    const reader = new FileReader()
    reader.onload = event => {
      try {
        const configuration = JSON.parse(event.target.result)

        if (configuration.sec_zones?.length) {
          conn.zones = configuration.sec_zones.map(zone => ({ id: zone.address, access_points: [] }))
          m.redraw()
        }

        conn.config = new R3ConfigModel({ controller: conn.controller, configuration })
      } catch (err) {
        conn.config = null
        this.onError(err, 'Ошибка загрузки файла конфигурации: Неверный формат файла')
      }
    }

    reader.readAsText(conn.config_file)
  }

  createConnectionCard(conn, idx) {
    return m('form.card.shadow.mb-3', { onsubmit: event => { event.preventDefault(); this.onAddConnection() } }, [
      m('.card-header.d-flex.justify-content-between.align-items-center', [
        conn.controller || m(''),
        this.newConn_ === conn
          ? m('button.btn.btn-outline-success', { type: 'submit' }, m('i.fas.fa-plus'))
          : m('button.btn.btn-outline-danger', { type: 'button', onclick: () => this.integration_.connections.splice(idx, 1) }, m('i.far.fa-trash-alt'))
      ]),
      m('.card-body', [
        m(SelectInput, {
          name: 'Контроллер',
          model: conn,
          model_prop: 'controller',
          options: this.controllers_.map(ctl => ({ value: ctl, name: ctl })),
          onchange: () => { conn.config.controller = conn.controller },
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
          options: BAUDS.map(baud => ({ name: baud, value: baud })),
          value_type: 'integer',
          css_class: 'mb-1',
        }),

        m(FileInput, {
          model: conn,
          disabled: !conn.controller,
          model_prop: 'config_file',
          css_class: 'mb-4',
          name: 'Файл конфигурации МС-1',
          on_change: this.loadConfigFile.bind(this, conn)
        }),

        m(R3ZonesInput, { zones: conn.zones, points: this.points_ })
      ])
    ])
  }

  componentView() {
    return m('.container', [
      m('nav.navbar.navbar-expand-lg.navbar-light.bg-light.p-3.mb-3.shadow', [
        this.integration_
          ? m('form.form-inline', { onsubmit: event => { event.preventDefault(); this.onSave() } }, [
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
          ])
          : m('.d-flex.flex-grow-1.justify-content-center', m('.spinner-border'))
      ]), // navbar

      this.integration_
        ? [
          this.integration_.connections.map(conn => this.createConnectionCard(conn)),
          this.createConnectionCard(this.newConn_)
        ]
        : null
    ])
  }
}
