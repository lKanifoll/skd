'use strict'
import m from 'mithril'
import AccessPointModel from '../models/access-point'
import DeviceModel from '../models/device'

export default class AccessPointAdd {
  constructor() {
    this.point_ = new AccessPointModel()
    this.readers_ = []
    this.fields_ = [
      { prop: 'uuid', name: 'ID', placeholder: 'UUID', disabled: true, oninput: null },
      { prop: 'name', name: 'Имя', placeholder: 'Введите имя', disabled: false, oninput: value => { this.point_.name = value } },
      { prop: 'trraA', name: 'Территория на стороне А', placeholder: 'Укажите территорию на стороне А', disabled: false, oninput: value => { this.point_.terraA = value } },
      { prop: 'trraB', name: 'Территория на стороне B', placeholder: 'Укажите территорию на стороне Б', disabled: false, oninput: value => { this.point_.terraB = value } }
    ]
    this.selects_ = [
      { prop: 'readerA', name: 'Считыватель на стороне А', options: this.readers_, oninput: value => { this.point_.readerA = value } },
      { prop: 'readerB', name: 'Считыватель на стороне B', options: this.readers_, oninput: value => { this.point_.readerB = value } }
    ]
  }

  clearStatus() {
    m.render(document.getElementById('status_container'), null)
  }

  set success(message) {
    m.render(document.getElementById('status_container'), m('.alert.alert-success', message))
  }

  set error(message) {
    m.render(document.getElementById('status_container'), m('.alert.alert-danger', message))
  }

  createAccessPoint() {
    this.clearStatus()
    this.point_.create()
      .then(() => {
        this.success = `Точка прохода ${this.point_.name} успешно создана`
        this.point_ = new AccessPointModel()
      })
      .catch(err => {
        this.error = `Не удолось создать точку прохода: ${err.message}`
      })
  }

  oncreate() {
    this.readers_ = []
    this.selects_[0].options = this.readers_
    this.selects_[1].options = this.readers_
    DeviceModel.loadAll()
      .then(devices => {
        devices.forEach(device => {
          device.subdevices.forEach(subdev => {
            if (subdev.type === 'reader' && !subdev.access_point) {
              this.readers_.push(subdev)
            }
          })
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
      m('p.h3.text-center', 'Создать точку прохода'),
      m('#status_container'),
      m('div', [
        this.fields_.map(field => {
          return m('.form-group', { key: field.prop }, [
            m('label', { for: field.prop }, field.name ),
            m('input.form-control', {
              type: 'text',
              id: field.prop,
              disabled: field.disabled,
              placeholder: field.placeholder,
              value: this.point_[field.prop],
              oninput: m.withAttr('value', field.oninput)
            })
          ])
        }),

        this.selects_.map(select => {
          return m('.form-group', { key: select.prop }, [
            m('label', { for: `select_${select.prop}` }, select.name),
            m('select.form-control', {
              id: `select${select.prop}`,
              value: this.point_[select.prop].id,
              key: select.prop,
              oninput: m.withAttr('value', value => { this.point_[select.prop] = value })
            }, [
              m('option', { key: '123', value: '' }, ''),
              select.options.map(option => {
                return m('option', {
                  key: option.id,
                  value: option.id,
                  selected: option.uuid === this.point_[select.prop]
                }, option.description)
              })
            ]),
          ])
        }),

        m('button.btn.btn-outline-dark', { type: 'button', onclick: () => { this.createAccessPoint() } }, 'Создать')
      ])
    ])
  }
}
