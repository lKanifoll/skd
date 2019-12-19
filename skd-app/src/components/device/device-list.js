'use strict'
import m from 'mithril'
import DeviceModel from '../../models/device'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import InfoModel from '../../models/info'
import Status from '../status'
import AuthService from '../../services/auth'
import Util from '../../util'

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

    this.vpnMembers_ = []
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

        this.getVpnMembers()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Не удалось загрузить данные: ${err.message}`
      })
  }

  getVpnMembers() {
    m.request({
      method: 'GET',
      url: '/api/v1/vpn/members',
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
    .then(res => {
      this.vpnMembers_ = res.vpn_members
      this.vpnMembers_.sort((a, b) => a.serial < b.serial ? -1 : 1)
      m.redraw()
    })
    .catch(err => {
      if (err.status === 401) { return m.route.set('/login', { redirect: '/skd/device_list' }) }
      this.status_.error = `Ошибка при загрузке списка контроллеров: ${err.message}`
      m.redraw()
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

    this.controllers_.sort()
  }

  onSaveDevice(device) {
    if (!device.modifyed) { return }

    device.save()
      .then(() => m.redraw())
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/skd/device_list' }) }
        this.status_.error = `Ошибка при сохранении устройства "${device.name}": ${err.message}`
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

  async onUpdateControllerDevices(controller) {
    this.getVpnMembers()
    try {
      const devices = this.mCtrlDevices_.get(controller)
      for (let device of devices) {
        await device.reload()
      }
    } catch (err) {
      if (err.status === 401) { return m.route.set('/login', { redirect: '/skd/devices_list' }) }
      this.status_.error(`Error updating devices status: ${err.message}`)
    }
    m.redraw()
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
        m('.input-group.mb-3', [
          m('.input-group-prepend', m('span.input-group-text', 'Модель')),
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
          if (subdev.access_point || subdev.type === 'tamper' || subdev.type === 'link') { subdev.error_status ? statusClass = 'text-danger' : statusClass = 'text-success' }
          return m('.form-row.align-items-center', [
            m('.col-auto.mb-1', m('i.fas.fa-circle', { class: subdev.error_status ? 'text-danger' : 'text-success' })),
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
              value: this.points_.get(subdev.access_point) ? this.points_.get(subdev.access_point) : 'Не используется'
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
        m('button.btn.btn-outline-dark.float-right.my-2.mx-1', { onclick: () => this.selectedDevice_ = null }, m('i.far.fa-window-minimize')),
        m('button.btn.btn-outline-dark.float-right.my-2', {
          type: 'button',
          onclick: event => {
            this.onUpdateDevice(device)
            event.stopPropagation()
          }
        }, m('i.fa.fa-sync-alt')),
        m('button.btn.btn-outline-dark.float-right.my-2.mx-1', { onclick: this.onSaveDevice.bind(this, device) }, m('i.far.fa-save')),
      ]) // div
  }

  createDevicesTable(devices) {
    return m('table.table.table-hover.text-center', { device_table: true }, [
      m('thead', [
        m('tr', { onclick: () => this.selectedDevice_ = null }, [
          m('th', 'Адрес'),
          m('th', 'Описание'),
          m('th', 'Модель'),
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
              m('td.align-middle', device.vendor),
              m('td.align-middle', [
                device.has_error ? m('.spinner-grow.spinner-grow-sm.text-danger.mx-2') : m('i.fas.fa-circle.text-success.mx-2'),
                device.has_link ? null : m('i.fas.fa-network-wired.text-danger.mx-2'),
                device.body_opened ? m('i.fas.fa-lock-open.text-danger.mx-2') : null
              ]),
              m('td.align-middle', [
                m('button.btn.btn-outline-danger.btn-sm.mx-1', {
                  type: 'button',
                  onclick: event => {
                    this.onDeleteDevice(device)
                    event.stopPropagation()
                  }
                }, m('i.fas.fa-trash-alt'))
              ])
            ])
          }

        }) // devices
      ]) // tbody
    ])
  }

  createControllerCard(controller, devices) {
    const member = this.vpnMembers_.find(item => item.serial === controller)
    let status = null
    if (controller !== this.info_.serial && member) { status = member.online ?
      m('span.badge.badge-pill.badge-success.ml-1', m('i.fas.fa-wifi')):
      m('span.badge.badge-pill.badge-danger.ml-1', m('i.fas.fa-wifi'))
    }

    return m('.card.mb-4.shadow', { key: 'card_' + controller, style: 'min-width: 700px' }, [
      m('.card-header', [
        m('h5', [
          controller === this.info_.serial ? m('i.fa.fa-home.mr-1.text-success') : null,
          `Сегмент контроллера ${controller}`,
           status,
          m('button.btn.btn-outline-dark.float-right.btn-sm', { onclick: this.onUpdateControllerDevices.bind(this, controller) }, m('i.fas.fa-sync-alt'))
        ]),
      ]),
      m('.card-body', this.createDevicesTable(devices))
    ])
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
}
