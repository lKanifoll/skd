'use strict'
import m from 'mithril'
import DeviceModel from '../../models/device'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import InfoModel from '../../models/info'
import Status from '../status'

export default class DeviceList {
  constructor() {
    this.devices_ = []
    this.controllers_ = []
    this.selectedController_ = ''
    this.mCtrlDevices_ = new Map()
    this.points_ = new Map()
    this.status_ = new Status()
    this.selectedDevice_ = null
    this.info_ = {}

    this.onMouseDown_ = event => {
      if (this.selectedDevice_ !== null && event.target.closest('[device_table]') === null) {
        this.selectedDevice_ = null
        m.redraw()
      }
    }
  }

  view() {
    const cards = []
    if (this.selectedController_) {
      cards.push(this.createControllerCard(this.selectedController_, this.mCtrlDevices_.get(this.selectedController_)))
    } else {
      this.mCtrlDevices_.forEach((devices, controller) => {
        cards.push(this.createControllerCard(controller, devices))
      })
    }

    return m('device_list', [
      // Navigation
      m('nav.navbar.navbar-expand-lg.navbar-light.bg-light.mb-4.shadow', [
        // Controllers select
        m('.input-group.col-lg-3.my-2', [
          m('select.custom-select', {
            value: this.selectedController_,
            oninput: m.withAttr('value', value => {
              this.selectedController_ = value
            })
          }, [
            m('option', { value: '', selected: this.selectedController_ === '' }, 'Все контроллеры'),
            m('option', {
              value: this.info_.serial,
              selected: this.selectedController_ === this.info_.serial
            }, `Текущий (${this.info_.serial})`),
            this.controllers_.map(controller => {
              if (controller !== this.info_.serial) {
                return m('option', { key: controller, value: controller, selected: this.selectedController_ === controller }, controller)
              }
            })
          ])
        ]),

        // Name search
        m('.input-group.col-lg-4.my-2', [
          m('.input-group-prepend', m('span.input-group-text', m('i.fa.fa-search'))),
          m('input.form-control', {
            type: 'search',
            placeholder: 'Поиск устройств по имени',
            oninput: m.withAttr('value', value => {
              const found = this.devices_.filter(device => {
                return device.name.toLocaleLowerCase().indexOf(value.toLocaleLowerCase()) !== -1
              })
              this.makeDeviceMap(found)
            })
          })
        ])
      ]),
      m('#device_list_status'),
      cards
    ])
  }

  onremove() {
    document.body.removeEventListener('mousedown', this.onMouseDown_)
  }

  oncreate() {
    m.mount(document.getElementById('device_list_status'), this.status_)

    // Close opened device card
    document.body.addEventListener('mousedown', this.onMouseDown_)

    InfoModel.load()
      .then(info => {
        this.info_ = info
        return AccessPointsFactory.loadAll()
      })
      .then(points => {
        points.forEach(point => { this.points_.set(point.uuid, point.name) })
        return DeviceModel.loadAll()
      })
      .then(devices => {
        this.devices_ = devices
        if (!this.devices_.length) {
          this.status_.success = 'Нет подключённых устройств'
        }
        this.makeDeviceMap(this.devices_)
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Не удалось загрузить данные: ${err.message}`
      })
  }

  makeDeviceMap(devices) {
    this.mCtrlDevices_.clear()
    this.controllers_ = []

    devices.forEach(device => {
      let array = this.mCtrlDevices_.get(device.controller)
      if (!array) {
        array = []
        this.mCtrlDevices_.set(device.controller, array)
      }
      array.push(device)
    })

    // Sort devices by address
    this.mCtrlDevices_.forEach((value, key) => {
      this.controllers_.push(key)
      value.sort((a, b) => {
        if (a.address > b.address) { return 1 }
        else if (a.address < b.address) { return -1 }
        else { return 0 }
      })
    })
  }

  onSaveModifiedDevices(devices) {
    this.status_.clear()
    const promises = []
    devices.forEach(device => {
      if (device.modifyed) {
        promises.push(device.save())
      }
    })
    if (promises.length) {
      Promise.all(promises)
        .then(() => {
          devices.forEach(item => item.modifyed = false)
          this.status_.success = `Изменения успешно сохранены`
        })
        .catch(err => {
          if (err.status === 401) { m.route.set('/login'); return }
          this.status_.error = `Не удалось сохранить изменения: ${err.message}`
          m.redraw()
        })
    } else {
      this.status_.success = `Нет изменений`
    }
  }

  onDeleteDevice(device) {
    device.delete()
      .then(() => {
        const devices = this.mCtrlDevices_.get(device.controller)
        this.mCtrlDevices_.set(device.controller, devices.filter(dev => dev.uuid !== device.uuid))
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Не удалось удалить устройство "${device.name}": ${err.message}`
      })
  }

  onUpdateDevice(device) {
    device.reload()
      .then(() => m.redraw())
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Не удалось получить данные устройства "${device.name}": ${err.message}`
      })
  }

  createDeviceInput(device) {
    return m('', [
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Описание')),
          m('input.form-control', {
            type: 'text',
            id: `${device.uuid}.dev_name`,
            value: device.name,
            oninput: m.withAttr('value', value => { device.name = value; device.modifyed = true })
          }),
        ]),
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Адрес')),
          m('input.form-control', {
            type: 'text',
            value: device.address,
            readonly: true
          })
        ]),
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Модель')),
          m('input.form-control', {
            type: 'text',
            value: device.model_name,
            readonly: true
          })
        ]),
        m('.input-group.mb-3', [
          m('.input-group-prepend', m('span.input-group-text', 'Описание приозводителя')),
          m('input.form-control', {
            type: 'text',
            value: device.vendor,
            readonly: true
          })
        ]),
        m('.card-title.my-2.font-weight-bold', 'Периферия'),
        device.subdevices.map(subdev => {
          if (subdev.type === 'enclosure') { return }

          let statusClass = 'text-secondary'
          if (subdev.access_point) { subdev.error_status ? statusClass = 'text-danger' : statusClass = 'text-success' }
          return m('.form-row.align-items-center', [
            m('.col-auto.mb-1', m('i.fa.fa-circle', { class: subdev.error_status ? 'text-danger' : 'text-success' })),
            m('.col-lg.mb-1', [
              m('input.form-control', {
                type: 'text',
                id: `${subdev.id}.name`,
                value: subdev.name,
                readonly: true,
                oninput: m.withAttr('value', value => { subdev.name = value; device.modifyed = true })
              })
            ]),
            m('.col-auto.mb-1', [
              m('input.form-control', {
                type: 'text',
                id: `${subdev.id}.address`,
                readonly: true,
                value: subdev.address
              }),
            ]),
            m('.col-auto.mb-1', m('input.form-control', {
              type: 'text',
              class: 'form-control',
              id: `${subdev.id}.type`,
              readonly: true,
              value: subdev.type_name
            })),
            m('.col-lg.mb-1', m('input.form-control', {
              type: 'text',
              id: `${subdev.id}_access_point`,
              readonly: true,
              value: this.points_.get(subdev.access_point) ? this.points_.get(subdev.access_point) : 'Не привязано'
            })),
            m('.col-md.mb-1', m('input.form-control', {
              type: 'text',
              id: `${subdev.id}_error_status`,
              readonly: true,
              class: statusClass,
              value: subdev.error_status || 'Работает'
            })),
          ])
        }), // subdevices
        m('button.btn.btn-outline-dark.float-right.my-2.ml-1', { onclick: () => this.selectedDevice_ = null }, m('i.fa.fa-compress')),
        m('button.btn.btn-outline-dark.float-right.my-2.mx-1', {
          type: 'button',
          onclick: event => {
            this.onUpdateDevice(device)
            event.stopPropagation()
          }
        }, m('i.fa.fa-refresh')),
      ]) // div
  }

  createDevicesTable(devices) {
    return m('table.table.table-hover.text-center', { device_table: true }, [
      m('thead', [
        m('tr', { onclick: () => this.selectedDevice_ = null }, [
          m('th', 'Адрес'),
          m('th', 'Описание'),
          m('th', 'Модель'),
          m('th', 'Описание производителя'),
          m('th', 'Периферия'),
          m('th', 'Состояние'),
          m('th', ''),
        ])
      ]), // thead
      m('tbody', [
        devices.map(device => {
          if (this.selectedDevice_ === device.uuid) {
            return m('td.text-left', {
              colspan: 7,
              key: 'td_' + device.uuid,
              class: device.modifyed ? 'table-warning' : '',
            }, m('.card.shadow', m('.card-body', this.createDeviceInput(device))))
          } else {
            return m('tr', {
              key: 'tr_' + device.uuid,
              class: device.modifyed ? 'table-warning' : '',
              style: 'cursor: pointer',
              onclick: event => { this.selectedDevice_ = device.uuid; event.stopPropagation() }
            }, [
              m('td.align-middle', device.address),
              m('td.align-middle', device.name),
              m('td.align-middle', device.model_name),
              m('td.align-middle', device.vendor),
              m('td.align-middle', device.subdevices.length),
              device.subdevices.find(sub => sub.error_status && sub.access_point) === undefined ?
                m('td.align-middle', m('i.fa.fa-circle.text-success')):
                m('td.align-middle', m('.spinner-grow.spinner-grow-sm.text-danger')),
              m('td.align-middle', [
                m('button.btn.btn-outline-dark.btn-sm.mx-1.my-1.', {
                  type: 'button',
                  onclick: event => {
                    this.onUpdateDevice(device)
                    event.stopPropagation()
                  }
                }, m('i.fa.fa-refresh')),
                m('button.btn.btn-outline-danger.btn-sm.mx-1', {
                  type: 'button',
                  onclick: event => {
                    this.onDeleteDevice(device)
                    event.stopPropagation()
                  }
                }, m('i.fa.fa-trash'))
              ])
            ])
          }

        }) // devices
      ]) // tbody
    ])
  }

  createControllerCard(controller, devices) {
    return m('.card.mb-4.shadow', { key: 'card_' + controller, style: 'min-width: 700px' }, [
      m('.card-header', [
        m('h5', [
          controller === this.info_.serial ? m('i.fa.fa-home.mr-1.text-success') : null,
          `Сегмент контроллера ${controller}`,
          m('button.btn.btn-outline-dark.float-right.btn-sm', { onclick: () => this.onSaveModifiedDevices(devices) }, 'Сохранить')
        ]),
      ]),
      m('.card-body', this.createDevicesTable(devices))
    ])
  }
}
