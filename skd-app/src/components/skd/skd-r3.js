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
import CustomDialog from '../common/custom-dialog'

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
    this.deleteZonesDialog_ = {
      shown: false,
      conn: null,
      configuration: null,
      mergedZones: [],
      zonesToDelete: [] // [{ id: 1, access_points: [] }, ...]
    }
    this.connInitialStates_ = {}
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
        this.newConn_.controller = ''
        this.updateConnInitialState(this.newConn_.data, 'newConn')
        this.newConn_.onchange(() => { this.onConnChange(this.newConn_, 'newConn') })

        // If deleted controllers have setups
        this.integration_.connections.forEach(conn => {
          if (this.controllers_.every(serial => conn.controller !== serial)) {
            this.controllers_.push(conn.controller)
          }
          this.updateConnInitialState(conn.data)
          conn.onchange(() => { this.onConnChange(conn) })
          conn.zones.forEach(zone => zone.onchange(() => { this.onConnChange(conn) }))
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
      this.integration_.connections.forEach(conn => { conn.message = '' })
    } catch (err) {
      if (err.status === 400) { this.status_.error = 'Неверный формат файла конфигурации' } else { this.onError(err) }
    }
    this.saving_ = false
  }

  onAddConnection(conn) {
    const config = conn.config
    const addingConn = new R3ConnectionModel(this.newConn_.data)
    addingConn.config = config
    this.newConn_ = new R3ConnectionModel()

    this.integration_.connections.push(addingConn)
    this.updateConnInitialState(this.newConn_.data, addingConn.controller)
    addingConn.onchange(() => { this.onConnChange(addingConn) })
    addingConn.message = 'Изменения не сохранены'

    this.updateConnInitialState(this.newConn_.data, 'newConn')
    this.newConn_.onchange(() => { this.onConnChange(this.newConn_, 'newConn') })

    if (config) {
      this.configsMap_.set(config.controller, config.configuration)
    }
  }

  onDeleteConnection(conn, idx) {
    const config = conn.config

    this.integration_.connections.splice(idx, 1)
    if (config) {
      this.configsMap_.delete(config.controller)
    }
  }

  updateConnInitialState(data, connName) {
    this.connInitialStates_[connName || data.controller] = JSON.parse(JSON.stringify(data))
  }

  onConnChange(conn, connName) {
    if (this.isConnInInitialState(connName || conn.controller, conn)) {
      conn.message = ''
    } else {
      conn.message = 'Изменения не сохранены'
    }
  }

  isConnInInitialState(connName, conn) {
    const initialStates = this.connInitialStates_[connName]
    if (!initialStates) return false
    return Object.keys(initialStates)
      .every(key => {
        const initStateValue = initialStates[key]
        const currentValue = conn.data[key]
        return (
          initStateValue === currentValue
          || (key === 'zones' && JSON.stringify(initStateValue) === JSON.stringify(currentValue))
        )
      })
  }

  loadConfigFile(conn) {
    if (!conn.config_file) { return }
    const reader = new FileReader()

    reader.readAsText(conn.config_file)

    reader.onload = event => {
      try {
        const configuration = JSON.parse(event.target.result)

        if (configuration.sec_zones?.length) {
          if (conn.zones.length) {
            // merge existing and imorting zones
            this.mergeConfigurations(conn, configuration)
          } else {
            conn.zones = configuration.sec_zones.map(importingZone => ({ id: importingZone.address, access_points: [] }))
            conn.config = new R3ConfigModel({ controller: conn.controller, configuration })
            m.redraw()
          }
        } else {
          conn.config = new R3ConfigModel({ controller: conn.controller, configuration })
        }
      } catch (err) {
        conn.config = null
        this.onError(err, 'Ошибка загрузки файла конфигурации: Неверный формат файла')
      }
    }
  }

  mergeConfigurations(conn, configuration) {
    const mergingZones = [...conn.zones]
    const zonesToDelete = []

    configuration.sec_zones.forEach(importingZone => {
      if (conn.zones.every(existingZone => existingZone.id !== importingZone.address)) {
        // add new zone
        mergingZones.push({ id: importingZone.address, access_points: [] })
      }
    })

    conn.zones.forEach(existingZone => {
      if (configuration.sec_zones.every(importingZone => existingZone.id !== importingZone.address)) {
        // zone to ask to delete
        zonesToDelete.push(existingZone)
      }
    })

    if (zonesToDelete.length) {
      const dialog = this.deleteZonesDialog_
      dialog.conn = conn
      dialog.mergedZones = mergingZones
      dialog.zonesToDelete = zonesToDelete
      dialog.shown = true
      dialog.configuration = configuration
      m.redraw()
    } else {
      conn.zones = mergingZones
      conn.sortZones()
      conn.config = new R3ConfigModel({ controller: conn.controller, configuration })
      m.redraw()
    }
  }

  closeDeleteZonesDialog() {
    const dialog = this.deleteZonesDialog_

    dialog.shown = false
    dialog.conn = null
    dialog.zonesToDelete = []
    dialog.mergedZones = []
    dialog.configuration = null
    m.redraw()
  }

  createDeleteZonesDialog() {
    const dialog = this.deleteZonesDialog_

    if (!dialog.shown) { return null }

    const addExtraZones = () => {
      const conn = dialog.conn

      conn.zones = dialog.mergedZones
      conn.sortZones()
      conn.config = new R3ConfigModel({ controller: conn.controller, configuration: dialog.configuration })
      this.closeDeleteZonesDialog()
    }
    const removeExtraZones = () => {
      const conn = dialog.conn
      const newZones = dialog.mergedZones
        .filter(zone => dialog.zonesToDelete.every(zoneToDelete => zoneToDelete.id !== zone.id))
        .sort((a, b) => a.id - b.id)

      conn.zones = newZones
      conn.config = new R3ConfigModel({ controller: conn.controller, configuration: dialog.configuration })
      conn.message = 'Изменения не сохранены'
      this.closeDeleteZonesDialog()
    }
    const cancelCb = () => {
      const conn = dialog.conn
      const config = this.configsMap_.get(conn.controller)

      if (config) { conn.config_file = { name: 'Файл загружен' } } else {
        conn.config_file = {}
      }

      this.closeDeleteZonesDialog()
    }

    return m(CustomDialog, {
      showConfirmBtn: false,
      showCancelBtn: false,
      cancelCb,
      header: 'Обнаружен конфликт',
      body: [
        m('', [
          m('.mb-4', 'В импортируемом файле конфигурации отсутствуют некоторые из имеющихся охранных зон. Что сделать c ними в случае сохранения изменений?'),
          m('.font-weight-bold.mb-2', 'Отсутствующие в конфигурации зоны:'),
          m('.overflow-auto-y.mx-2', { style: 'max-height: 640px' }, [
            m('ul.list-group', dialog.zonesToDelete.map(zone => {
              const configZone = dialog.conn.config?.configuration.sec_zones.find(confZone => confZone.address === zone.id)
              return m(
                'li.list-group-item.text-break', m('.d-flex', [
                  m('strong.mr-4', zone.id),
                  m('.mr-4', configZone ? configZone.description : 'Отсутствует в конфигурации'),
                  m('', zone.access_points.length
                    ? `Точки прохода: ${zone.access_points
                      .map(zonePointUuid => this.points_.find(point => point.uuid === zonePointUuid).name)
                      .join(', ')}`
                    : '')
                ])
              )
            }))
          ])
        ])
      ],
      footer: [
        m('button.btn.btn-outline-secondary.ml-2', {
          type: 'button',
          onclick: () => cancelCb(),
        }, 'Отмена'),
        m('button.btn.btn-outline-primary.ml-2', {
          type: 'button',
          onclick: () => removeExtraZones(),
        }, 'Убрать'),
        m('button.btn.btn-outline-primary.ml-2', {
          type: 'button',
          onclick: () => addExtraZones(),
        }, 'Добавить')
      ]
    })
  }

  createConnectionCard(conn, idx) {
    const controllerOptions = this.controllers_
      .filter(ctl => (ctl === conn.controller || !this.integration_.connections.some(connection => connection.controller === ctl)))
      .map(ctl => ({ value: ctl, name: ctl }))
    if (this.newConn_ === conn) { controllerOptions.unshift({ name: '', value: '' }) }

    return m('form.card.shadow.mb-3', { onsubmit: event => { event.preventDefault(); this.onAddConnection(conn) } }, [
      m('.card-header.d-flex.justify-content-between.align-items-center', [
        m('.d-flex.align-items-center', [
          m('.mr-2', conn.controller || ''),
          m('.text-secondary', conn.message)
        ]),
        this.newConn_ === conn
          ? m('button.btn.btn-outline-success', { type: 'submit' }, m('i.fas.fa-plus'))
          : m('button.btn.btn-outline-danger', { type: 'button', onclick: () => { this.onDeleteConnection(conn, idx) } }, m('i.far.fa-trash-alt'))
      ]),
      m('.card-body', [
        m('', [
          m(SelectInput, {
            name: 'Контроллер',
            model: conn,
            model_prop: 'controller',
            options: controllerOptions,
            onchange: () => { if (conn.config) { conn.config.controller = conn.controller; m.redraw() } },
            css_class: 'mb-1',
            required: true
          }),

          m(TextInput, {
            name: 'Адрес удаленного сервера',
            model: conn,
            model_prop: 'ms1_address',
            required: true,
            css_class: 'mb-1',
            min_length: 1
          }),

          m(SelectInput, {
            name: 'Скорость интерфейса RS-485 R3',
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
            name: 'Файл со списком зон',
            on_change: this.loadConfigFile.bind(this, conn),
            uploadSameFile: true
          }),
        ]),

        m(R3ZonesInput, {
          points: this.points_, connectionModel: conn, zones: conn.zones, onchange: this.onConnChange.bind(this)
        })
      ])
    ])
  }

  componentView() {
    return m('', [
      m('nav.navbar.navbar-expand-lg.navbar-light.sticky-top.bg-light.p-3.mb-3.shadow', [
        this.integration_
          ? m('form.form-inline', { onsubmit: event => { event.preventDefault(); this.onSave() } }, [
            m('.mr-2', m(SelectInput, {
              model: this.integration_,
              model_prop: 'state',
              name: 'Состояние',
              options: [{ value: 'ACTIVE', name: 'Включена' }, { value: 'INACTIVE', name: 'Выключена' }]
            })),

            m('button.btn.btn-outline-primary', {
              type: 'submit',
              disable: this.saving_
            }, this.saving_ ? m('.spinner-grow.spinner-grow-sm') : 'Сохранить')
          ])
          : m('.d-flex.flex-grow-1.justify-content-center', m('.spinner-border'))
      ]), // navbar

      m('#r3_integration_status'),

      this.createDeleteZonesDialog(),

      m('.row', [
        this.integration_
          ? [
            this.integration_.connections.map(conn => m('.col-lg-6', this.createConnectionCard(conn))),
            m('.col-lg-6', this.createConnectionCard(this.newConn_))
          ]
          : null
      ]),
    ])
  }
}
