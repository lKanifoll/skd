'use strict'
import m from 'mithril'
import ConfirmDialog from './confirm-dialog'

export default class AccessPointEdit {
  constructor(vnode) {
    this.point_ = vnode.attrs.access_point
    this.readers_ = vnode.attrs.readers.filter(reader => { return (reader.access_point === '' || reader.access_point === this.point_.uuid) })
    this.nonReaders_ = vnode.attrs.non_readers.filter(device => { return device.access_point === '' || device.access_point === this.point_.uuid })
    this.delete_callback = vnode.attrs.delete_callback
    this.status_ = m('')
    this.fields_ = [
      { prop: 'name', prop_name: 'Имя', placeholder: 'Введите имя', oninput: value => { this.point_.name = value } },
      { prop: 'terraA', prop_name: 'Территория на стороне А', placeholder: 'Введите название территории А', oninput: value => { this.point_.terraA = value } },
      { prop: 'terraB', prop_name: 'Территория на стороне B', placeholder: 'Введите название территории Б', oninput: value => { this.point_.terraB = value } },
    ]
    this.selects_ = [
      { prop: 'readerA', name: 'Считыватель на стороне А', options: this.readers_, oninput: value => { this.point_.readerA = value.uuid } },
      { prop: 'readerB', name: 'Считыватель на стороне B', options: this.readers_, oninput: value => { this.point_.readerB = value.uuid } }
    ]

    this.selectedDevice_ = null
    this.attachDevices_ = this.nonReaders_.slice(0)
    this.nonReaders_ = this.nonReaders_.filter(device => { return device.access_point !== this.point_.uuid })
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

  createDevicesCard() {
    if (!this.point_.devices.length) {
      return m('')
    }

    const devices = []
    this.attachDevices_.forEach(device => {
      this.point_.devices.find(uuid => {
        if (uuid === device.uuid) {
          devices.push(device)
          return true
        }
      })
    })

    return m('div', { class: 'input-group' }, [
      m('div', { class: 'input-group-prepend' }, m('span', { class: 'input-group-text' }, 'Устройства')),
      m('ul', { class: 'list-group' }, [
        devices.map(device => {
          return [
            m('li', { key: `device_list_${device.uuid}`, class: 'list-group-item' }, m('div', { class: 'input-group' }, [
              m('div', { class: 'input-group-prepend'}, m('span', { class: 'input-group-text' }, device.description)),
              m('button', {
                type: 'button',
                class: 'btn btn-sm btn-outline-danger',
                onclick: () => {
                  this.point_.detachDevice(device.uuid)
                  device.access_point = ''
                  this.nonReaders_.push(device)
                }
              }, 'X')
            ])),
          ]
        })
      ])
    ])
  }

  createDevicesSelect() {
    if (this.nonReaders_.length) {
      this.selectedDevice_ = this.nonReaders_[0]
    }

    return m('div', { class: 'input-group' }, [
      m('select', {
        class: 'form-control',
        oninput: m.withAttr('value', value => {
          this.selectedDevice_ = this.nonReaders_.find(device => { return device.uuid === value })
        })
      }, [
        this.nonReaders_.map((device, idx) => {
          return m('option', { key: `non-reader-${device.uuid}`, selected: idx === 0, value: device.uuid }, device.description)
        })
      ]),
      m('div', { class: 'input-group-append' }, m('button', {
        type: 'button',
        class: 'btn btn-outline-dark',
        onclick: () => {
          if (this.selectedDevice_) {
            this.point_.attachDevice(this.selectedDevice_.uuid)
            this.selectedDevice_.access_point = this.point_.uuid
            this.nonReaders_ = this.nonReaders_.filter(device => { return device.uuid !== this.selectedDevice_.uuid })
          }
        }
      }, 'Прикрепить'))
    ])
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
              m('button', {
                type: 'button',
                class: 'btn btn-outline-danger',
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

          // Non-reader devices
          this.createDevicesCard(),
          m('br'),

          // Add non-reader device
          this.createDevicesSelect()
        ]) // card-body
      ]), // card

      m('div', { id: 'confirm_delete_dialog' })
    ])
  }
}
