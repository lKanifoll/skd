'use strict'
import m from 'mithril'
import Status from '../status'
import AbstractAccessPointModel from '../../models/access-point/abstract-access-point'
import ConfirmDialog from '../confirm-dialog'
import jquery from 'jquery'

class AbstractAccessPoint {
  constructor() {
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
      }
    ]

    this.status_ = new Status()
    this.selectedExtParam_ = ''

    this.controller_ = ''
  }

  oninit(vnode) {
    this.onTypeChanged_ = vnode.attrs.on_type_changed
    this.point_ = vnode.attrs.access_point
    this.onCreated_ = vnode.attrs.on_created_cb
    this.onDeleted_ = vnode.attrs.delete_callback || (() => {})
    this.onSave_ = vnode.attrs.save_callback || (() => {})

    const checkDevice = dev => dev.access_point === '' || dev.access_point === this.point_.uuid

    this.readers_ = vnode.attrs.readers.filter(checkDevice)
    this.inputs_ = vnode.attrs.inputs.filter(checkDevice)
    this.locks_ = vnode.attrs.locks.filter(checkDevice)

    this.extParams_ = vnode.attrs.ext_params
    this.usedExtParams_ = this.point_.getUsedExtParams(this.extParams_)
    this.unusedExtParams_ = []
    this.extParams_.descriptions.forEach(dsc => {
      if (this.usedExtParams_.find(used => used.name === dsc.name) === undefined) {
        this.unusedExtParams_.push(dsc)
      }
    })
  }

  oncreate() {
    m.mount(document.getElementById(`${this.point_.uuid}_status_container`), this.status_)
  }

  onupdate(vnode) {
    if (this.point_ !== vnode.attrs.access_point) {
      m.mount(document.getElementById(`${this.point_.uuid}_status_container`), null)
      this.oninit(vnode)
      const element = document.getElementById(`${this.point_.uuid}_status_container`)
      if (element) {
        m.mount(element, this.status_)
      }
    }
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

    if (this.point_.lock && this.locks_.find(lock => lock.id === this.point_.lock) === undefined) {
      ok = false
    }

    if (this.point_.open_sensor && this.inputs_.find(sensor => sensor.id === this.point_.open_sensor) === undefined) {
      ok = false
    }

    if (this.point_.remote_button && this.inputs_.find(button => button.id === this.point_.remote_button) === undefined) {
      ok = false
    }

    // Validate ext parameters
    this.usedExtParams_.forEach(dsc => {
      if (dsc.type === 'integer' && Number.isNaN(parseInt(this.point_.getExtParam(dsc.name), 10))) {
        document.getElementById('ext_param_' + dsc.name).classList.add('is-invalid')
        jquery(`#${this.point_.uuid}_ext_collapse`).collapse('show')
        ok = false
      }
    })

    return ok
  }

  onCreateAccessPoint() {
    if (!this.validate()) { return }

    this.status_.clear()
    this.point_.create()
      .then(() => { this.onCreated_() })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Не удалось создать точку прохода: ${err.message}`
      })
  }

  onSaveAccessPoint() {
    if (!this.validate()) { return }

    this.status_.clear()
    this.point_.save()
      .then(() => {
        this.status_.success = `Данные успешно сохранены`
        this.onSave_()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка сохранения данных: ${err.message}`
      })
  }

  onDeleteAccessPoint() {
    this.status_.clear()
    this.point_.delete()
      .then(() => {
        this.onDeleted_(this.point_)
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка при удалении ${this.point_.name}: ${err.message}`
      })
  }

  createTypeInput() {
    if (this.onTypeChanged_) {
      return m('.input-group.mb-1', [
        m('.input-group-prepend', m('span.input-group-text', 'Тип')),
        m('select.custom-select', {
          value: this.point_.type,
          oninput: m.withAttr('value', value => { this.onTypeChanged_(value) })
        }, [
          AbstractAccessPointModel.TYPES_NAMES.map(tn => {
            return m('option', { value: tn.type, selected: this.point_.type === tn.type }, tn.name)
          })
        ])
      ])
    }
    // Access point type
    return m('.input-group.mb-1', [
      m('.input-group-prepend', m('span.input-group-text', 'Тип')),
      m('input.form-control.text-info', {
        type: 'text',
        value: AbstractAccessPointModel.TYPES_NAMES.find(dsc => dsc.type === this.point_.type).name,
        disabled: true
      })
    ])
  }

  createTextFieldsInputs() {
    return this.fields_.map(field => {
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
  }

  createRemoteButtonSelect() {
    return m('.input-group', [
      m('.input-group-prepend', m('span.input-group-text', 'Кнопка удалённого открытия')),
      m('select.custom-select', {
        class: this.point_.remote_button && this.inputs_.find(input => input.id === this.point_.remote_button) === undefined ? 'is-invalid' : '',
        value: this.point_.remote_button,
        oninput: m.withAttr('value', value => {
          this.point_.remote_button = value
          // Remove collisions with button and open sensors
          if (this.point_.button && this.point_.button === this.point_.remote_button) {
            this.point_.button = ''
          }
          if (this.point_.open_sensor && this.point_.open_sensor === this.point_.remote_button) {
            this.point_.open_sensor = ''
          }
          if (this.point_.side_a_open_sensor && this.point_.side_a_open_sensor === this.point_.remote_button) {
            this.point_.side_a_open_sensor = ''
          }
          if (this.point_.side_b_open_sensor && this.point_.side_b_open_sensor === this.point_.remote_button) {
            this.point_.side_b_open_sensor = ''
          }
        })
      }, [
        m('option', { value: '', selected: this.point_.remote_button === '' }, ''),
        this.inputs_.map(input => {
          return m('option', {
            key: input.id,
            value: input.id,
            selected: input.id === this.point_.remote_button.id
          }, input.description)
        })
      ]),
      m('.invalid-feedback', 'Назначенное устройство не существует или занято, выберите другое!')
    ])
  }

  createLockAndSensorInputs() {
    return m('div', [
      // Lock
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('span.input-group-text', 'Реле замка')),
        m('select.custom-select', {
          class: this.point_.lock && this.locks_.find(lock => lock.id === this.point_.lock) === undefined ? 'is-invalid' : '',
          value: this.point_.lock,
          oninput: m.withAttr('value', value => this.point_.lock = value)
        }, [
          m('option', { value: '', selected: this.point_.lock === '' }, ''),
          this.locks_.map(lock => {
            return m('option', {
              key: lock.id,
              value: lock.id,
              selected: this.point_.lock === lock.id
            }, lock.description)
          })
        ]),
        m('.invalid-feedback', 'Назначенное устройство не существует или занято, выберите другое!')
      ]),

      // Open sensor
      m('.input-group', [
        m('.input-group-prepend', m('span.input-group-text', 'Датчик положения двери')),
        m('select.custom-select', {
          class: this.point_.open_sensor && this.inputs_.find(input => input.id === this.point_.open_sensor) === undefined ? 'is-invalid' : '',
          value: this.point_.open_sensor,
          oninput: m.withAttr('value', value => {
            this.point_.open_sensor = value
            // Remove collisions with button and remote button
            if (this.point_.remote_button && value === this.point_.remote_button) {
              this.point_.remote_button = ''
            }
            if (this.point_.button && value === this.point_.button) {
              this.point_.button = ''
            }
          })
        }, [
          m('option', { value: '', selected: this.point_.open_sensor === '' }, ''),
          this.inputs_.map(input => {
            return m('option', {
              key: input.id,
              value: input.id,
              selected: this.point_.open_sensor === input.id
            }, input.description)
          })
        ]),
        m('.invalid-feedback', 'Назначенное устройство не существует или занято, выберите другое!')
      ])
    ])
  }

  createControlButtons() {
    if (this.onCreated_) {
      return m('button.btn.btn-outline-success', { type: 'submit' }, m('i.fa.fa-plus'))
    } else {
      return [
        m('button.btn.btn-outline-dark.mr-1', { type: 'submit' }, m('i.fa.fa-save')),
        m('button.btn.btn-outline-danger', {
          type: 'button',
          'data-toggle': 'modal',
          'data-target': `#delete_${this.point_.uuid}`,
          onclick: () => {
            m.mount(document.getElementById('confirm_delete_dialog'), {
              view: () => {
                return m(ConfirmDialog, {
                  id: `delete_${this.point_.uuid}`,
                  question: `Вы действительно хотите удалить точку прохода "${this.point_.name}"?`,
                  on_confirm_cb: () => { this.onDeleteAccessPoint() }
                })
              }
            })
          }
        }, m('i.fa.fa-trash'))
      ]
    }
  }

  createCardHeader() {
    return m('.card-header', [
      m('.row', [
        m('.col.d-flex.align-items-center',
          this.onCreated_ ?
            m('h5', `Новая точка прохода "${this.point_.name}"`) :
            m('h5', `Точка прохода "${this.point_.name}"`)
        ),
        m('.col.text-right', this.createControlButtons()),
      ])
    ])
  }

  createExtParamsInputs() {
    jquery(`#${this.point_.uuid}_ext_collapse`).on('show.bs.collapse', () => {
      m.render(document.getElementById(`#${this.point_.uuid}_ext_collapse_ctl`), [
        m('i.fa.fa-angle-double-up'), ' Дополнительные параметры ', m('i.fa.fa-angle-double-up')
      ])
    })
    jquery(`#${this.point_.uuid}_ext_collapse`).on('hide.bs.collapse', () => {
      m.render(document.getElementById(`#${this.point_.uuid}_ext_collapse_ctl`), [
        m('i.fa.fa-angle-double-down'), ' Дополнительные параметры ', m('i.fa.fa-angle-double-down')
      ])
    })

    if (this.unusedExtParams_.length && !this.selectedExtParam_) {
      this.selectedExtParam_ = this.unusedExtParams_[0].name
    }

    return m('.mt-2', [
      m('button.btn.btn-link.btn-block.text-dark', {
        type: 'button',
        id: `#${this.point_.uuid}_ext_collapse_ctl`,
        'data-toggle': 'collapse',
        'data-target': `#${this.point_.uuid}_ext_collapse`,
        'aria-controls': `${this.point_.uuid}_ext_collapse`,
        'aria-expanded': 'false',
        onclick: () => { jquery(`#${this.point_.uuid}_ext_collapse`).collapse('toggle') }
      }, m('i.fa.fa-angle-double-down'), ' Дополнительные параметры ', m('i.fa.fa-angle-double-down')),
      m(`.collapse#${this.point_.uuid}_ext_collapse`, [
        // Used ext parameters
        this.usedExtParams_.map(dsc => {
          const paramValue = this.point_.getExtParam(dsc.name)
          return m('.input-group.mt-1', { access_points_table: true }, [
            m('.input-group-prepend', m('button.btn.btn-outline-danger', {
              type: 'button',
              onclick: () => {
                this.point_.removeExtParam(dsc.name)
                this.unusedExtParams_.push(dsc)
                this.usedExtParams_ = this.usedExtParams_.filter(item => item.name !== dsc.name)
              }
            }, m('i.fa.fa-trash'))),
            m('.input-group-prepend', m('span.input-group-text', dsc.description)),
            dsc.type === 'boolean' ?
              // Select
              m('select.custom-select', {
                id: 'ext_param_' + dsc.name,
                value: paramValue,
                oninput: m.withAttr('value', value => { this.point_.setExtParam(dsc.name, value === 'true'); m.redraw() })
              }, [
                m('option', { value: 'true', selected: paramValue }, 'Да'),
                m('option', { value: 'false', selected: paramValue }, 'Нет')
              ]):
              // Or input
              m('input.form-control', {
                id: 'ext_param_' + dsc.name,
                value: paramValue,
                type: 'text',
                oninput: event => {
                  let value = event.target.value
                  switch (dsc.type) {
                    case 'integer':
                      value = parseInt(value, 10)
                      if (Number.isNaN(value)) { value = '' }
                      break
                    case 'boolean': value = !!value; break
                  }
                  this.point_.setExtParam(dsc.name, value)
                  event.target.classList.remove('is-invalid')
                }
              }, paramValue)
          ])
        }),
        // Unused ext parameters select
        m('.input-group.mt-2', [
          m('.input-group-prepend', m('button.btn.btn-outline-success', {
            type: 'button',
            onclick: () => {
              if (this.selectedExtParam_) {
                const param = this.unusedExtParams_.find(item => item.name === this.selectedExtParam_)
                this.point_.setExtParam(this.selectedExtParam_, param.default_value)
                this.unusedExtParams_ = this.unusedExtParams_.filter(item => item.name !== this.selectedExtParam_)
                this.usedExtParams_.push(param)
                this.selectedExtParam_ = ''
              }
            }
          }, m('i.fa.fa-plus'))),
          m('select.custom-select', {
            value: this.selectedExtParam_,
            oninput: m.withAttr('value', value => this.selectedExtParam_ = value)
          }, [
            m('option', { value: '', selected: !this.selectedExtParam_ }, ''),
            this.unusedExtParams_.map(param => {
              let value = param.default_value
              if (typeof param.default_value === 'boolean') { value = value ? 'Да' : 'Нет' }
              if (typeof param.default_value === 'string') { value = `"${value}"` }
              return m('option', { value: param.name, selected: this.selectedExtParam_ === param.name }, `${param.description} (по умолчанию: ${value})`)
            })
          ])
        ])
      ])
    ])
  }

  view() {
    return m('form.card.shadow', {
      onsubmit: event => {
        event.preventDefault()
        this.onCreated_ ? this.onCreateAccessPoint() : this.onSaveAccessPoint()
      },
      key: this.point_.uuid
    }, [
      this.createCardHeader(),
      m('.card-body', [
        m(`#${this.point_.uuid}_status_container`),
        this.createInputs(),
        this.createExtParamsInputs()
      ]), // card-body
      m('#confirm_delete_dialog')
    ]) // card
  }
}

export default AbstractAccessPoint
