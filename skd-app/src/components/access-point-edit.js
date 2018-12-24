'use strict'
import m from 'mithril'
import DeviceModel from '../models/device'

export default class AccessPointEdit {
  constructor(vnode) {
    this.point_ = vnode.attrs.access_point
    this.readers_ = vnode.attrs.readers
    this.status_ = m('')
    this.fields_ = [
      { prop: 'name', prop_name: 'Имя', placeholder: 'Введите имя', oninput: (value) => { this.point_.name = value } },
      // { prop: 'side_a_reader', prop_name: 'Считыватель на стороне А' }
    ]
  }

  set error(message) {
    this.status_ = m('div', { class: 'alert alert-danger', role: 'alert' }, message)
  }

  oncreate() {
    DeviceModel.loadAll()
      .then(devices => {
        this.readers_ = devices.filter(device => { return device.type === 'reader' })
      })
      .catch(err => {
        this.error = `Не удалось загрузить данные: ${err.message}`
      })
  }

  view() {
    return m('access_point_edit', [
      m('div', { class: 'card' }, [
        m('div', { class: 'card-header' }, [
          m('h5', `Точка прохода "${this.point_.name}"`,
          m('button', { class: 'btn btn-outline-danger float-right', onclick: () => { this.point_.delete() } }, 'Удалить'))
        ]),
        m('div', { class: 'card-body' }, m('div', { class: 'input-group' }, [
          this.fields_.map(field => {
            return [
              m('div', { class: 'input-group-prepend' }, m('span', { class: 'input-group-text' }, field.prop_name)),
              m('input', {
                class: 'form-control',
                value: this.point_[field.prop],
                placeholder: field.placeholder,
                oninput: m.withAttr('value', field.oninput)
              })
            ]
          }),
          m('ul', { class: 'list-group list-group-flush' },[
            this.point_.devices.map(device => {
              return m('ul', { class: 'list-group-item'}, device)
            })
          ])
        ]))
      ])
    ])
  }
}
