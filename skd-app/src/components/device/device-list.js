'use strict'
import m from 'mithril'
import DeviceModel from '../../models/device'
import AccessPointModel from '../../models/access-point'
import Status from '../status'

export default class DeviceList {
  constructor() {
    this.mCtrlDevices_ = new Map()
    this.points_ = new Map()
    this.status_ = new Status()
    this.selectedDevice_ = null
  }

  view() {
    const cards = []
    this.mCtrlDevices_.forEach((devices, controller) => {
      cards.push(this.createControllerCard(controller, devices))
    })
    return m('device_list', [
      m('h3.text-center.mb-4', 'Используемые устройства'),
      m('#device_list_status'),
      cards
    ])
  }

  oncreate() {
    m.mount(document.getElementById('device_list_status'), this.status_)

    AccessPointModel.loadAll()
      .then(points => {
        points.forEach(point => { this.points_.set(point.uuid, point.name) })
        return DeviceModel.loadAll()
      })
      .then(devices => {
        this.mCtrlDevices_.clear()
        devices.forEach(device => {
          let array = this.mCtrlDevices_.get(device.controller)
          if (!array) {
            array = []
            this.mCtrlDevices_.set(device.controller, array)
          }
          array.push(device)
        })
        if (this.mCtrlDevices_.size === 0) {
          this.status_.success = 'Нет подключённых устройств'
        } else {
          // Sort devices by name
          this.mCtrlDevices_.forEach(value => {
            value.sort((a, b) => {
              if (a.address > b.address) { return 1 }
              else if (a.address < b.address) { return -1 }
              else { return 0 }
            })
          })
        }
      })
      .catch(err => {
        this.status_.error = `Не удалось загрузить список устройств: ${err.message}`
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
        this.status_.error = `Не удалось удалить устройство "${device.name}": ${err.message}`
      })
  }

  onUpdateDevice(device) {
    device.reload().catch(err => this.status_.error = `Не удалось получить данные устройства "${device.name}": ${err.message}`)
  }

  createDeviceInput(device) {
    return m('div', [
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Имя')),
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
          m('.input-group-prepend', m('span.input-group-text', 'Описание')),
          m('input.form-control', {
            type: 'text',
            value: device.address,
            readonly: true
          })
        ]),
        m('.card-title.my-2.font-weight-bold', 'Периферия'),
        device.subdevices.map(subdev => {
          return m('.form-row.align-items-center', [
            m('.col-lg.mb-1', [
              m('input.form-control', {
                type: 'text',
                id: `${subdev.id}.name`,
                value: subdev.name,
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
              value: subdev.type
            })),
            m('.col-lg.mb-1', m('input.form-control', {
              type: 'text',
              id: `${subdev.id}_access_point`,
              readonly: true,
              value: this.points_.get(subdev.access_point) ? this.points_.get(subdev.access_point) : 'Не привязано'
            }))
          ])
        }), // subdevices
        m('button.btn.btn-outline-dark.float-right.my-2', { onclick: () => { this.selectedDevice_ = null} }, 'Скрыть')
      ]) // div
  }

  createDevicesTable(devices) {
    return m('table.table.table-hover', [
      m('thead', [
        m('tr', { onclick: () => { this.selectedDevice_ = null} }, [
          m('th', { scope: 'col' }, '#'),
          m('th', { scope: 'col' }, 'Адрес'),
          m('th', { scope: 'col' }, 'Имя'),
          m('th', { scope: 'col' }, 'Описание'),
          m('th', { scope: 'col' }, 'Периферия'),
          m('th', { scope: 'col' }, 'Удалить'),
        ])
      ]),
      m('tbody', [
        devices.map((device, idx) => {
          if (this.selectedDevice_ === device.uuid) {
            return m('td', {
              colspan: 6,
              key: device.uuid,
              class: device.modifyed ? 'table-warning' : '',
            }, m('.card.shadow', m('.card-body', this.createDeviceInput(device))))
          } else {
            return m('tr', {
              key: device.uuid,
              class: device.modifyed ? 'table-warning' : '',
              style: 'cursor: pointer',
              onclick: () => { this.selectedDevice_ = device.uuid }
            }, [
              m('th.align-middle', { scope: 'row' }, idx + 1),
              m('td.align-middle', device.address),
              m('td.align-middle', device.name),
              m('td.align-middle', device.vendor),
              m('td.align-middle', device.subdevices.length),
              m('td.align-middle', [
                m('button.btn.btn-outline-dark.btn-sm.mr-2.my-1', {
                  onclick: event => {
                    this.onUpdateDevice(device)
                    event.stopPropagation()
                  }
                }, m('i.fa.fa-refresh')),
                m('button.btn.btn-outline-danger.btn-sm', {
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
    return m('.card.mb-4.shadow', [
      m('.card-header', [
        m('h5', `Контроллер ${controller}`, m('button', {
          class: 'btn btn-outline-dark float-right btn-sm',
          onclick: () => { this.onSaveModifiedDevices(devices) }
        }, 'Сохранить')),
      ]),
      m('.card-body', this.createDevicesTable(devices))
    ])
  }
}
