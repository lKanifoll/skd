'use strict'
import m from 'mithril'
import ConfirmDialog from '../confirm-dialog'

export default class AccessPointEdit {
  constructor(vnode) {
    this.point_ = vnode.attrs.access_point
    this.readers_ = vnode.attrs.readers.filter(reader => { return (reader.access_point === '' || reader.access_point === this.point_.uuid) })
    this.nonReaders_ = vnode.attrs.non_readers.filter(subdev => { return subdev.access_point === '' || subdev.access_point === this.point_.uuid })
    this.delete_callback = vnode.attrs.delete_callback
    this.fields_ = [
      { prop: 'name', prop_name: 'Имя', placeholder: 'Введите имя', oninput: value => { this.point_.name = value } },
      { prop: 'terraA', prop_name: 'Территория на стороне А', placeholder: 'Введите название территории А', oninput: value => { this.point_.terraA = value } },
      { prop: 'terraB', prop_name: 'Территория на стороне B', placeholder: 'Введите название территории Б', oninput: value => { this.point_.terraB = value } },
    ]
    this.selects_ = [
      { prop: 'readerA', name: 'Считыватель на стороне А', options: this.readers_, oninput: value => { this.point_.readerA = value.uuid } },
      { prop: 'readerB', name: 'Считыватель на стороне B', options: this.readers_, oninput: value => { this.point_.readerB = value.uuid } }
    ]

    this.selectedSubdev_ = null
    this.attachedSubdevs_ = []
    this.point_.devices.forEach(id => {
      const found = this.nonReaders_.find(subdev => subdev.id === id)
      if (found) {
        found.access_point = this.point_.uuid
        this.attachedSubdevs_.push(found)
      }
    })
    this.nonReaders_ = this.nonReaders_.filter(device => { return device.access_point !== this.point_.uuid })
  }

  clearStatus() {
    m.render(document.getElementById(`${this.point_.uuid}_status_container`), null)
  }

  set success(message) {
    m.render(document.getElementById(`${this.point_.uuid}_status_container`), m('.alert.alert-success', { role: 'alert' }, message))
  }

  set error(message) {
    m.render(document.getElementById(`${this.point_.uuid}_status_container`), m('.alert.alert-danger', { role: 'alert' }, message))
  }

  saveAccessPoint() {
    this.clearStatus()
    this.point_.save()
      .then(() => {
        this.success = `Данные успешно сохранены`
      })
      .catch(err => {
        this.error = `Ошибка сохранения данных: ${err.message}`
      })
  }

  deleteAccessPoint() {
    this.clearStatus()
    this.point_.delete()
      .then(() => {
        this.delete_callback(this.point_)
      })
      .catch(err => {
        this.error = `Ошибка при удалении ${this.point_.name}: ${err.message}`
      })
  }

  createDevicesCard() {
    if (!this.point_.devices.length) {
      return null
    }

    return m('.input-group', [
      m('.input-group-prepend', m('span.input-group-text', 'Устройства')),
      m('ul.list-group', [
        this.attachedSubdevs_.map(subdev => {
          return [
            m('li.list-group-item', { key: `device_list_${subdev.id}` }, m('.input-group', [
              m('.input-group-prepend', m('span.input-group-text', subdev.description)),
              m('button.btn.btn-sm.btn-outline-danger', {
                type: 'button',
                onclick: () => {
                  this.point_.detachDevice(subdev.id)
                  subdev.access_point = ''
                  this.nonReaders_.push(subdev)
                  this.attachedSubdevs_ = this.attachedSubdevs_.filter(item => item.id !== subdev.id)
                }
              }, 'X')
            ])),
          ]
        })
      ])
    ])
  }

  createDevicesSelect() {
    if (!this.selectedSubdev_ && this.nonReaders_.length) {
      this.selectedSubdev_ = this.nonReaders_[0]
    }

    return m('.input-group', [
      m('select.form-control', { oninput: m.withAttr('value', value => {
          this.selectedSubdev_ = this.nonReaders_.find(subdev => subdev.id === value)
        }) },
        this.nonReaders_.map(subdev => {
          return m('option', { key: `non-reader-${subdev.id}`, selected: this.selectedSubdev_.id === subdev.id, value: subdev.id }, subdev.description)
        })
      ),
      m('.input-group-append', m('button.btn.btn-outline-dark', {
        type: 'button',
        onclick: () => {
          if (this.selectedSubdev_) {
            this.point_.attachDevice(this.selectedSubdev_.id)
            this.selectedSubdev_.access_point = this.point_.uuid
            this.nonReaders_ = this.nonReaders_.filter(subdev => subdev.id !== this.selectedSubdev_.id)
            this.attachedSubdevs_.push(this.selectedSubdev_)
            this.selectedSubdev_ = null
            if (this.nonReaders_.length) {
              this.selectedSubdev_ = this.nonReaders_[0]
            }
          }
        }
      }, 'Прикрепить'))
    ])
  }

  view() {
    return m('access_point_edit', { key: this.point_.uuid }, [
      m('.card', [
        m('.card-header', [
          m('.container', m('.row', [
            m('.col', [
              m('h5', `Точка прохода "${this.point_.name}"`)
            ]),
            m('.col.text-right', m('.btn-group', { role: 'group' }, [
              m('button.btn.btn-outline-success', { type: 'button', onclick: () => { this.saveAccessPoint() } }, 'Сохранить'),
              m('button.btn.btn-outline-danger', {
                type: 'button',
                'data-toggle': 'modal',
                'data-target': `#delete_${this.point_.uuid}`,
                onclick: () => {
                  m.mount(document.getElementById('confirm_delete_dialog'), {
                    view: () => {
                      return m(ConfirmDialog, {
                        id: `delete_${this.point_.uuid}`,
                        question: `Вы действительно хотите удалить "${this.point_.name}"`,
                        on_confirm_cb: () => { this.deleteAccessPoint() }
                      })
                    }
                  })
                }
              }, 'Удалить')
            ])),
          ]))
        ]),
        m('.card-body', [
          m(`#${this.point_.uuid}_status_container`),
          m('.input-group.mb-2',
            this.fields_.map(field => {
              return [
                m('.input-group-prepend', m('span.input-group-text', { key: field.prop }, field.prop_name)),
                m('input.form-control', {
                  type: 'text',
                  value: this.point_[field.prop],
                  placeholder: field.placeholder,
                  oninput: m.withAttr('value', field.oninput),
                  key: field.prop
                })
              ]
            })
          ),
          m('.input-group',
            // Readres selects
            this.selects_.map(select => {
              return m('.input-group.mb-1', [
                m('.input-group-prepend', { key: select.prop }, m('span.input-group-text', select.name)),
                m('select.form-control', {
                  id: `select_${select.prop}`,
                  key: select.prop,
                  value: this.point_[select.prop],
                  oninput: m.withAttr('value', value => {
                    const reader = this.readers_.find(reader => { return reader.id === value })
                    if (reader) {
                      this.point_[select.prop] = reader.id
                    } else {
                      this.point_[select.prop] = ''
                    }
                  })
                }, [
                  m('option', { key: `${select.prop}_option`, value: '' }, ''),
                  select.options.map(option => {
                    return m('option', { key: option.prop, value: option.id }, option.description)
                  })
                ]),
              ])
            }),
          ),

          // Non-reader devices
          this.createDevicesCard(),
          m('br'),

          // Add non-reader device
          this.createDevicesSelect()
        ]) // card-body
      ]), // card

      m('#confirm_delete_dialog')
    ])
  }
}
