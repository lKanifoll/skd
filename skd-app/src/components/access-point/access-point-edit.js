'use strict'
import m from 'mithril'
import ConfirmDialog from '../confirm-dialog'
import Status from '../status'
import AccessPointModel from '../../models/access-point'

export default class AccessPointEdit {
  constructor(vnode) {
    this.onCreated_ = vnode.attrs.on_created_cb
    this.point_ = vnode.attrs.access_point
    this.readers_ = vnode.attrs.readers.filter(reader => { return (reader.access_point === '' || reader.access_point === this.point_.uuid) })
    this.nonReaders_ = vnode.attrs.non_readers.filter(subdev => { return subdev.access_point === '' || subdev.access_point === this.point_.uuid })
    this.delete_callback = vnode.attrs.delete_callback
    this.fields_ = [
      { prop: 'name', prop_name: 'Имя', placeholder: 'Введите имя', oninput: event => {
        this.point_.name = event.target.value
        event.target.classList.remove('is-invalid')
      } },
      {
        prop: 'privilege',
        prop_name: 'Уровень привилегий',
        placeholder: 'Введите минимальный уровень привилегий',
        oninput: event => {
          const priv = parseInt(event.target.value, 10)
          if (isNaN(priv) || priv < 0) {
            this.point_.privilege = ''
            event.target.classList.add('is-invalid')
          } else {
            this.point_.privilege = priv
            event.target.classList.remove('is-invalid')
          }
        }
      },
      { prop: 'terraA', prop_name: 'Территория на стороне А', placeholder: 'Введите название территории А', oninput: event => { this.point_.terraA = event.target.value } },
      { prop: 'terraB', prop_name: 'Территория на стороне B', placeholder: 'Введите название территории Б', oninput: event => { this.point_.terraB = event.target.value } },
    ]
    this.selects_ = [
      { prop: 'readerA', name: 'Считыватель на стороне А', options: this.readers_, oninput: value => { this.point_.readerA = value.uuid } },
      { prop: 'readerB', name: 'Считыватель на стороне B', options: this.readers_, oninput: value => { this.point_.readerB = value.uuid } },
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

    this.status_ = new Status()
  }

  oncreate() {
    m.mount(document.getElementById(`${this.point_.uuid}_status_container`), this.status_)
  }

  saveAccessPoint() {
    if (!this.validate()) { return }

    this.status_.clear()
    this.point_.save()
      .then(() => {
        this.status_.success = `Данные успешно сохранены`
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка сохранения данных: ${err.message}`
      })
  }

  deleteAccessPoint() {
    this.status_.clear()
    this.point_.delete()
      .then(() => {
        this.delete_callback(this.point_)
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка при удалении ${this.point_.name}: ${err.message}`
      })
  }

  createAccessPoint() {
    if (!this.validate()) { return }

    this.status_.clear()
    this.point_.create()
      .then(() => { this.onCreated_() })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Не удалось создать точку прохода: ${err.message}`
      })
  }

  createDevicesCard() {
    if (!this.point_.devices.length) {
      return null
    }

    return m('.mb-4', [
      m('ul.list-group', [
        this.attachedSubdevs_.map(subdev => {
          return [
            m('li.list-group-item.d-flex.align-items-center', { key: `device_list_${subdev.id}` }, [
              m('button.btn.btn-sm.btn-outline-danger.mr-3', {
                type: 'button',
                onclick: () => {
                  this.point_.detachDevice(subdev.id)
                  subdev.access_point = ''
                  this.nonReaders_.push(subdev)
                  this.attachedSubdevs_ = this.attachedSubdevs_.filter(item => item.id !== subdev.id)
                }
              }, m('i.fa.fa-trash')),
              m('span.list-group-text', subdev.description),
            ]),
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
      m('.input-group-prepend', m('button.btn.btn-outline-success', {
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
      }, m('i.fa.fa-plus'))),
      m('select.custom-select', { oninput: m.withAttr('value', value => {
          this.selectedSubdev_ = this.nonReaders_.find(subdev => subdev.id === value)
        }) },
        this.nonReaders_.map(subdev => {
          return m('option', { key: `non-reader-${subdev.id}`, selected: this.selectedSubdev_.id === subdev.id, value: subdev.id }, subdev.description)
        })
      ),
    ])
  }

  validate() {
    let ok = true
    if (!this.point_.name) {
      document.getElementById(`${this.point_.uuid}_name_input`).classList.add('is-invalid')
      ok = false
    }

    const privilege = this.point_.privilege
    if (privilege === '' || isNaN(privilege) || privilege < 0) {
      document.getElementById(`${this.point_.uuid}_privilege_input`).classList.add('is-invalid')
      ok = false
    }

    return ok
  }

  createControlButtons() {
    if (this.onCreated_) {
      return m('button.btn.btn-outline-success', {
        onclick: () => { this.createAccessPoint() }
      }, m('i.fa.fa-plus'))
    } else {
      return [
        m('button.btn.btn-outline-dark.mr-1', { type: 'button', onclick: () => { this.saveAccessPoint() } }, m('i.fa.fa-save')),
        m('button.btn.btn-outline-danger', {
          type: 'button',
          'data-toggle': 'modal',
          'data-target': `#delete_${this.point_.uuid}`,
          onclick: () => {
            m.mount(document.getElementById('confirm_delete_dialog'), {
              view: () => {
                return m(ConfirmDialog, {
                  id: `delete_${this.point_.uuid}`,
                  question: `Вы действительно хотите удалить точку прохода "${this.point_.name}"`,
                  on_confirm_cb: () => { this.deleteAccessPoint() }
                })
              }
            })
          }
        }, m('i.fa.fa-trash'))
      ]
    }
  }

  view() {
      return m('.card.shadow', { key: this.point_.uuid }, [
        m('.card-header', [
          m('.row', [
            m('.col.d-flex.align-items-center',
              this.onCreated_ ?
                m('h5', `Новая точка прохода "${this.point_.name}"`) :
                m('h5', `Точка прохода "${this.point_.name}"`)
            ),
            m('.col.text-right', this.createControlButtons()),
          ])
        ]), // card-header
        m('.card-body', [
          m(`#${this.point_.uuid}_status_container`),
          m('.mb-3', [
            // Access point type
            m('.input-group.mb-1', [
              m('.input-group-prepend', m('span.input-group-text', 'Тип')),
              m('select.custom-select', {
                value: this.point_.type,
                oninput: m.withAttr('value', value => this.point_.type = value)
              }, [
                AccessPointModel.TYPES_NAMES.map(dsc => {
                  return m('option', { value: dsc.type, selected: this.point_.type === dsc.type }, dsc.name)
                })
              ])
            ]),
            this.fields_.map(field => {
              return m('.input-group.mb-1', [
                m('.input-group-prepend', m('span.input-group-text', { key: field.prop }, field.prop_name)),
                m('input.form-control', {
                  type: 'text',
                  id: `${this.point_.uuid}_${field.prop}_input`,
                  value: this.point_[field.prop],
                  placeholder: field.placeholder,
                  oninput: field.oninput,
                  key: field.prop
                })
              ])
            })
          ]),
          m('.mb-3',
            // Readres selects
            this.selects_.map(select => {
              return m('.input-group.mb-1', { key: select.prop }, [
                m('.input-group-prepend', m('span.input-group-text', select.name)),
                m('select.custom-select', {
                  value: this.point_[select.prop],
                  oninput: m.withAttr('value', value => {
                    const reader = this.readers_.find(reader => reader.id === value)
                    if (reader) {
                      this.point_[select.prop] = reader.id
                    } else {
                      this.point_[select.prop] = ''
                    }
                  })
                }, [
                  m('option', { value: '' }, ''),
                  select.options.map(option => {
                    return m('option', { key: option.prop, value: option.id }, option.description)
                  })
                ]),
              ])
            }),
          ),

          // APB
          m('.input-group.mb-1', [
            m('.input-group-prepend', m('.input-group-text', ['АПБ', m('span.font-weight-bold.ml-1', ` ${this.point_.terraA} -> ${this.point_.terraB}`)])),
            m('select.custom-select', {
              value: this.point_.apbA,
              oninput: m.withAttr('value', value => {
                  this.point_.apbA = value === 'true'
                })
              }, [
                m('option', { value: 'false', selected: !this.point_.apbA }, 'Выключен'),
                m('option', { value: 'true', selected: this.point_.apbA }, 'Включен')
              ])
          ]),

          m('.input-group.mb-4', [
            m('.input-group-prepend', m('.input-group-text', ['АПБ', m('span.font-weight-bold.ml-1', ` ${this.point_.terraB} -> ${this.point_.terraA}`)])),
            m('select.custom-select', {
              value: this.point_.abpB,
              oninput: m.withAttr('value', value => {
                  this.point_.apbB = value === 'true'
                })
              }, [
                m('option', { value: 'false', selected: !this.point_.apbB }, 'Выключен'),
                m('option', { value: 'true', selected: this.point_.apbB }, 'Включен')
              ])
          ]),

          this.point_.devices.length ? m('h6.card-title', 'Устройства') : m(''),

          // Non-reader devices
          this.createDevicesCard(),

          // Add non-reader device
          this.createDevicesSelect()
        ]), // card-body
        m('#confirm_delete_dialog')
      ]) // card
  }
}
