'use strict'
import m from 'mithril'

export default class AccessPointEdit {
  constructor(vnode) {
    this.point_ = vnode.attrs.access_point
    this.readers_ = vnode.attrs.readers
    this.nonReaders_ = vnode.attrs.non_readers
    this.delete_callback = vnode.attrs.delete_callback
    this.status_ = m('')
    this.fields_ = [
      { prop: 'name', prop_name: 'Имя', placeholder: 'Введите имя', oninput: value => { this.point_.name = value } },
      { prop: 'terraA', prop_name: 'Территория на стороне А', placeholder: 'Введите название территории А', oninput: value => { this.point_.terraA = value } },
      { prop: 'terraB', prop_name: 'Территория на стороне B', placeholder: 'Введите название территории Б', oninput: value => { this.point_.terraA = value } },
    ]
    this.selects_ = [
      { prop: 'readerA', name: 'Считыватель на стороне А', options: this.readers_, oninput: value => { this.point_.readerA = value.uuid } },
      { prop: 'readerB', name: 'Считыватель на стороне B', options: this.readers_, oninput: value => { this.point_.readerB = value.uuid } }
    ]
  }

  set success(message) {
    this.status_ = m('div', { class: 'alert alert-success', role: 'alert' }, message)
  }

  set error(message) {
    this.status_ = m('div', { class: 'alert alert-danger', role: 'alert' }, message)
  }

  saveAccessPoint() {
    this.point_.save()
      .then(() => {
        this.success = `Данные успешно сохранены`
      })
      .catch(err => {
        this.error = `Ошибка сохранения данных: ${err.message}`
      })
  }

  deleteAccessPoint() {
    this.point_.delete()
      .then(() => {
        this.delete_callback(this.point_)
      })
      .catch(err => {
        this.error = `Ошибка при удалении ${this.point_.name}: ${err.message}`
      })
  }

  view() {
    return m('access_point_edit', { key: this.point_.uuid }, [
      m('div', { class: 'card' }, [
        m('div', { class: 'card-header align-center' }, [
          m('div', { class: 'container' }, m('div', { class: 'row' }, [
            m('div', { class: 'col' }, [
              m('h5', `Точка прохода "${this.point_.name}"`)
            ]),
            m('div', { class: 'col text-right' }, m('div', { class: 'btn-group', role: 'group' }, [
              m('button', { type: 'button', class: 'btn btn-outline-success', onclick: () => { this.saveAccessPoint() } }, 'Сохранить'),
              m('button', { type: 'button', class: 'btn btn-outline-danger', onclick: () => { this.deleteAccessPoint() } }, 'Удалить')
            ])),
          ]))
        ]),
        m('div', { class: 'card-body' }, [
          this.status_,
          m('div', { class: 'input-group' },
            this.fields_.map(field => {
              return [
                m('div', { class: 'input-group-prepend' }, m('span', { class: 'input-group-text', key: field.prop }, field.prop_name)),
                m('input', {
                  class: 'form-control',
                  value: this.point_[field.prop],
                  placeholder: field.placeholder,
                  oninput: m.withAttr('value', field.oninput),
                  key: field.prop
                })
              ]
            })
          ),
          m('div', { class: 'input-group' },
            // Selects
            this.selects_.map(select => {
              return [
                m('div', { class: 'input-group-prepend', key: select.prop }, m('span', { class: 'input-group-text' }, select.name)),
                m('select', {
                  class: 'form-control',
                  id: `select_${select.prop}`,
                  key: select.prop,
                  value: this.point_[select.prop],
                  oninput: m.withAttr('value', value => {
                    const reader = this.readers_.find(reader => { return reader.uuid === value })
                    if (reader) {
                      this.point_[select.prop] = reader.uuid
                    } else {
                      this.point_[select.prop] = ''
                    }
                  })
                }, [
                  m('option', { key: `${select.prop}_option`, value: '' }, ''),
                  select.options.map(option => {
                    return m('option', { key: option.prop, value: option.uuid }, option.description)
                  })
                ]),
              ]
            }),
          ),
          // m('ul', { class: 'list-group list-group-flush' },[
          //   this.point_.devices.map(device => {
          //     return m('ul', { class: 'list-group-item'}, device)
          //   })
          // ])
        ]) // card-body
      ]) // card
    ])
  }
}
