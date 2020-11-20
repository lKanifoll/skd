'use strict'
import m from 'mithril'
import DeviceModel from '../../models/device'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import InfoModel from '../../models/info'
import UserNotificationModel from '../../models/user-notification'
import Status from '../status'
import AuthService from '../../services/auth'
import Util from '../../util'
import CreateApDialog from './create-ap-dialog'
import ConfirmDialog from '../common/confirm-dialog'
import BooleanSelect from "../common/controls/boolean-select";
import SelectInput from "../common/controls/select-input";

export default class DeviceList {
  constructor() {
    this.devices_ = []
    this.controllers_ = []
    this.notifications_ = []
    this.selectedController_ = ''
    this.mCtrlDevices_ = new Map()
    this.points_ = new Map()
    this.status_ = new Status()
    this.selectedDevice_ = null
    this.info_ = {}
    this.inModal_ = false
    this.deleteDialog_ = m('div')

    this.onMouseDown_ = event => {
      if (!this.inModal_ && this.selectedDevice_ !== null && event.target.closest('[device_table]') === null) {
        this.selectedDevice_ = null
        m.redraw()
      }
    }

    this.vpnMembers_ = []
    this.loading_ = false
  }

  onremove() {
    document.body.removeEventListener('mousedown', this.onMouseDown_)
  }

  oncreate() {
    m.mount(document.getElementById('device_list_status'), this.status_)

    // Close opened device card
    document.body.addEventListener('mousedown', this.onMouseDown_)

    this.loading_ = true
    UserNotificationModel.loadAll()
      .then(notifications => {
        this.notifications_ = notifications
        return InfoModel.load()
      })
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
        this.loading_ = false
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Не удалось загрузить данные: ${err.message}`
        this.loading_ = false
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
      this.vpnMembers_.forEach(member => {
        const devices = this.mCtrlDevices_.get(member.serial)
        if (devices) {
          devices.forEach(dev => dev.controller_online = member.online)
        }
      })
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
        let addresA, addresB
        addresA = a.address.split('/').filter(el => {return !!el})
        addresB = b.address.split('/').filter(el => {return !!el})

        if (addresA[0] < addresB[0]) {
          return -1
        } else if (addresA[0] > addresB[0]) {
          return 1
        } else {
          if (addresA[1].length > addresB[1].length) {
            return 1
          } else if (addresA[1].length < addresB[1].length) {
              return -1
          } else {  
              if (addresA[1] > addresB[1]) {
                return 1
              } else if (addresA[1] < addresB[1]) {
                  return -1
              } else {  
                return 0
              }
          }
        }
      })
    })

    this.controllers_.sort()
  }

  async onSaveDevice(device) {
    if (!device.modified) { return }

    try {
      for (let notification of this.notifications_) {
        if (notification.modified) {
          await notification.save()
          notification.modified = false
        }
      }

      await device.save()
      m.redraw()
    } catch(err) {
      if (err.status === 401) { return m.route.set('/login', { redirect: '/skd/device_list' }) }
      this.status_.error = `Ошибка при сохранении устройства "${device.name}": ${err.message}`
    }
  }

  onSaveModifiedDevices(devices) {
    this.status_.clear()
    const promises = []
    devices.forEach(device => {
      if (device.modified) {
        promises.push(device.save())
      }
    })
    if (promises.length) {
      Promise.all(promises)
        .then(() => {
          devices.forEach(item => item.modified = false)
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

  onSetSubdevNotification(subdev, uuid) {
    if (subdev.notification && subdev.notification !== uuid) {
      const old = this.notifications_.find(item => item.uuid === subdev.notification)
      if (!old) { return }
      old.removeSubdevice(subdev)
      old.modified = true
    }

    if (uuid) {
      const newNtf = this.notifications_.find(item => item.uuid === uuid)
      newNtf.addSubdevice(subdev)
      newNtf.modified = true
    }

    subdev.notification = uuid
    subdev.device.modified = true
  }

  createDeviceInput(device) {
    return m('', [
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Описание')),
          m('input.form-control', {
            type: 'text',
            id: `${device.uuid}.dev_name`,
            value: device.name,
            oninput: m.withAttr('value', value => { device.name = value; device.modified = true })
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
            value: device.vendor,
            readonly: true
          })
        ]),

        m('.card-title.my-2.font-weight-bold', 'Периферия'),
        device.subdevices.map(subdev => {
          if (subdev.type === 'enclosure') { return }

          let statusClass = 'text-secondary'
          if (subdev.is_in_use) { statusClass = subdev.error_status ? 'text-danger' : 'text-success' }
          const circle = device.controller_online ?
            m('.col-auto.mb-1', m('i.fas.fa-circle', { class: subdev.error_status ? 'text-danger' : 'text-success' })):
            m('.col-auto.mb-1', m('i.fas.fa-circle.text-secondary', { style: 'opacity: .3' }))

          subdev.control = subdev.control === undefined || !!subdev.control

          return m('.form-row.align-items-center', [
            circle,
            m('.col-lg.mb-1', [
              m('input.form-control', {
                type: 'text',
                id: `${subdev.id}.name`,
                value: subdev.name,
                readonly: true,
                oninput: m.withAttr('value', value => { subdev.name = value; device.modified = true })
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

            // Line control notification
            m('.col-auto.mb-1', m(BooleanSelect, {
              model: subdev,
              model_prop: 'control',
              true_name: 'Контроль линии включён',
              false_name: 'Контроль линии выключен',
              disabled: subdev.type !== 'input'
            })),

            // User notification attachment
            m('.col-auto.mb-1', m(SelectInput, {
              model: subdev,
              model_prop: 'notification',
              options: [{ value: '', name: 'Без оповещения' }].concat(
                this.notifications_.map(notification => {
                  return { key: notification.uuid, selected: subdev.notification === notification.uuid, value: notification.uuid, name: notification.description }
                })
              ),
              disabled: subdev.type !== 'input',
              onchange: this.onSetSubdevNotification.bind(this)
            })),

            // Access point attachment
            m('.col-lg.mb-1', m('input.form-control', {
              type: 'text',
              id: `${subdev.id}_access_point`,
              readonly: true,
              value: this.points_.get(subdev.access_point) ? this.points_.get(subdev.access_point) : ''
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
        device.is_str20 ? m('button.btn.btn-link', { type: 'button', onclick: this.onCreateAccessPoint.bind(this, device) }, m('i.fas.fa-plus.mr-2.text-success'), m('span', 'создать точку прохода')) : null,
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

  onCreateAccessPoint(device) {
    this.inModal_ = true
    m.mount(document.getElementById('create_ap_dialog'), {
      view: () => { return m(CreateApDialog, { device, on_close: point => {
        this.inModal_ = false
        if (point) { this.points_.set(point.uuid, point.name); this.onUpdateDevice(device) }
      } }) }
    })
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
              class: device.modified ? 'table-warning' : '',
            }, m('.card.shadow', m('.card-body', this.createDeviceInput(device))))
          } else {
            return m('tr', {
              key: 'tr_' + device.uuid,
              class: device.modified ? 'table-warning' : '',
              style: 'cursor: pointer',
              onclick: event => { this.selectedDevice_ = device.uuid; event.stopPropagation() }
            }, [
              m('td.align-middle', device.address),
              m('td.align-middle', device.name),
              m('td.align-middle', device.vendor),
              m('td.align-middle',
                device.controller_online ?
                  [
                    device.has_error ? m('.spinner-grow.spinner-grow-sm.text-danger.mx-2') : m('i.fas.fa-circle.text-success.mx-2'),
                    device.has_link ? null : m('i.fas.fa-network-wired.text-danger.mx-2'),
                    device.body_opened ? m('i.fas.fa-lock-open.text-danger.mx-2') : null
                  ] :
                  [
                    device.has_error ? m('.spinner-grow.spinner-grow-sm.text-muted.mx-2', { style: 'opacity: .3' }) : m('i.fas.fa-circle.text-muted.mx-2', { style: 'opacity: .3' }),
                    device.has_link ? null : m('i.fas.fa-network-wired.text-muted.mx-2', { style: 'opacity: .3' }),
                    device.body_opened ? m('i.fas.fa-lock-open.text-muted.mx-2', { style: 'opacity: .3' }) : null
                  ]
              ),
              m('td.align-middle', [
                m('button.btn.btn-outline-danger.btn-sm.mx-1', {
                  type: 'button',
                  onclick: () => {
                    this.deleteDialog_ = m(ConfirmDialog, {
                      question: `Вы действительно хотите удалить ${device.name}?`,
                      on_confirm_cb: () => { this.onDeleteDevice(device); this.deleteDialog_ = undefined },
                      on_cancel_cb: () => { this.deleteDialog_ = undefined; m.redraw() },
                      id: 'deleteDialog'
                    })
                  },
                  onmousedown: event => event.stopPropagation()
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
      m('span.mr-2', m('i.fas.fa-wifi.text-success')):
      m('span.mr-2', m('i.fas.fa-wifi.text-danger'))
    }

    return m('.card.mb-4.shadow', { key: 'card_' + controller }, [
      m('.card-header', [
        m('h5', [
          controller === this.info_.serial ? m('i.fa.fa-home.mr-2.text-success') : null,
          status,
          `Сегмент контроллера ${controller}`,
          m('button.btn.btn-outline-dark.float-right.btn-sm', { onclick: this.onUpdateControllerDevices.bind(this, controller) }, m('i.fas.fa-sync-alt'))
        ]),
      ]),
      m('.card-body', [
        m('.overflow-auto-x', this.createDevicesTable(devices)),
        m('#device_delete_dialog')
      ])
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

    return m('device_list#device_list_container', [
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
      this.loading_ ? m('.d-flex.justify-content-center.mb-4', m('.spinner-border', { role: 'status' })) : null,
      cards,
      this.deleteDialog_,
      m('#create_ap_dialog')
    ])
  }
}
