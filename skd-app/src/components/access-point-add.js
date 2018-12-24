'use strict'
import m from 'mithril'
import AccessPointModel from '../models/access-point'
import DeviceModel from '../models/device'

export default class AccessPointAdd {
  constructor() {
    this.point_ = new AccessPointModel()
    this.readers_ = []
    this.status_ = m('div')
    this.fields_ = [
      { prop: 'uuid', name: 'ID', placeholder: 'UUID', disabled: true, oninput: null },
      { prop: 'name', name: 'Имя', placeholder: 'Введите имя', disabled: false, oninput: (value) => { this.point_.name = value } },
      { prop: 'trraA', name: 'Территория на стороне А', placeholder: 'Укажите территорию на стороне А', disabled: false, oninput: (value) => { this.point_.terraA = value } },
      { prop: 'trraB', name: 'Территория на стороне B', placeholder: 'Укажите территорию на стороне Б', disabled: false, oninput: (value) => { this.point_.terraB = value } }
    ]
    this.selects_ = [
      { prop: 'readerA', name: 'Считыватель на стороне А', options: this.readers_, oninput: (value) => { this.point_.readerA = value.uuid } },
      { prop: 'readerB', name: 'Считыватель на стороне B', options: this.readers_, oninput: (value) => { this.point_.readerB = value.uuid } }
    ]
  }

  set success(message) {
    this.status_ = m('div', { class: 'alert alert-success' }, message)
  }

  set error(message) {
    this.status_ = m('div', { class: 'alert alert-danger' }, message)
  }

  createAccessPoint() {
    this.point_.create()
      .then(() => {
        this.success = `Точка доступа ${this.point_.name} успешно создана`
      })
      .catch(err => {
        this.error = `Не удолось создать точку доступа: ${err.message}`
      })
  }

  oncreate() {
    this.readers_ = []
    this.selects_[0].options = this.readers_
    this.selects_[1].options = this.readers_
    DeviceModel.loadAll()
      .then(devices => {
        devices.forEach(device => {
          if (device.type === 'reader' && !device.access_point) {
            this.readers_.push(device)
          }
        })
        this.selects_[0].options = this.readers_
        this.selects_[1].options = this.readers_
      })
      .catch(err => {
        this.error = `Не удалось загрузить данные устройств: ${err.message}`
      })
  }

  view() {
    return m('access_point_add', [
      this.status_,
      m('p', { class: 'h3 text-center' }, 'Создать точку доступа'),
      m('form', [
        this.fields_.map(field => {
          return m('div', { class: 'form-group', key: field.prop }, [
            m('label', { for: field.prop }, field.name ),
            m('input', {
              type: 'text',
              class: 'form-control',
              id: field.prop,
              disabled: field.disabled,
              placeholder: field.placeholder,
              value: this.point_[field.prop],
              oninput: m.withAttr('value', field.oninput)
            })
          ])
        }),

        this.selects_.map(select => {
          // alert(JSON.stringify(select.options))
          return m('div', { class: 'form-group', key: select.prop }, [
            m('label', { for: `select${select.prop}`}, select.name),
            m('select', { class: 'form-control', id: `select${select.prop}` }, [
              select.options.map(option => {
                return m('option', option.name)
              })
            ]),
          ])
        }),

        m('button', { class: 'btn btn-outline-dark', onclick: () => { this.createAccessPoint() } }, 'Создать')

      ])
    ])
  }
}
