'use strict'
import m from 'mithril'
import DeviceModel from '../../models/device'
import AccessPointModel from '../../models/access-point'

export default class DeviceList {
  constructor() {
    this.mCtrlDevices_ = new Map()
    this.points_ = new Map()
  }

  oncreate() {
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
          this.success = 'Нет подключённых устройств'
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
        this.error = `Не удалось загрузить список устройств: ${err.message}`
      })
  }

  clearStatus() {
    m.render(document.getElementById('status_container'), null)
  }

  set success(message) {
    m.render(document.getElementById('status_container'), m('.alert.alert-success', { role: 'alert' }, message))
  }

  set error(message) {
    m.render(document.getElementById('status_container'), m('.alert.alert-danger', { role: 'alert' }, message))
  }

  saveModifiedDevices(devices) {
    this.clearStatus()
    const promises = []
    devices.forEach(device => {
      if (device.modifyed) {
        promises.push(device.save())
      }
    })
    if (promises.length) {
      Promise.all(promises)
      .then(() => { this.success = `Изменения успешно сохранены` })
      .catch(err => {
        this.error = `Не удалось сохранить изменения: ${err.message}`
        m.redraw()
      })
    } else {
      this.success = `Нет изменений`
    }
  }

  createDeviceInput(device) {
    return [
      m('div', [
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Имя')),
          m('input.form-control', {
            type: 'text',
            id: `${device.uuid}.dev_name`,
            value: device.name,
            oninput: m.withAttr('value', value => { device.name = value; device.modifyed = true })
          }),
        ]),
        m('.input-group.mb-3', [
          m('.input-group-prepend', m('span.input-group-text', 'Адрес')),
          m('input.form-control', {
            type: 'text',
            value: device.address,
            disabled: true
          })
        ]),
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
                disabled: true,
                value: subdev.address
              }),
            ]),
            m('.col-auto.mb-1', m('input.form-control', {
              type: 'text',
              class: 'form-control',
              id: `${subdev.id}.type`,
              disabled: true,
              value: subdev.type
            })),
            m('.col-lg.mb-1', m('input.form-control', {
              type: 'text',
              id: `${subdev.id}_access_point`,
              readonly: true,
              value: this.points_.get(subdev.access_point) ? this.points_.get(subdev.access_point) : 'Не привязано'
            }))
          ])
        })
      ])
    ] // device card
  }

  createControllerCard(controller, devices) {
    return m('.card.mb-4', [
      m('.card-header', [
        m('h5', `Контроллер ${controller}`, m('button', {
          class: 'btn btn-outline-dark float-right',
          onclick: () => { this.saveModifiedDevices(devices) }
        }, 'Сохранить')),
      ]),
      m('.list-group.list-group-flush', [
        devices.map(device => {
          return m('div', { class: 'list-group-item' }, [
            this.createDeviceInput(device)
          ])
        })
      ])
    ])
  }

  view() {
    const cards = []
    this.mCtrlDevices_.forEach((devices, controller) => {
      cards.push(this.createControllerCard(controller, devices))
    })
    return m('device_list', [
      m('h3.text-center.mb-2', 'Доступные устройства'),
      m('#status_container'),
      cards
    ])
  }
}
