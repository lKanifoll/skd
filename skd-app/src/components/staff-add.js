'use strict'

import m from 'mithril'
import StaffModel from '../models/staff'
import StaffPropertyModel from '../models/staff-property'
import DirectoryModel from '../models/directory'

export default class StaffForm {
  constructor() {
    this.employee_ = new StaffModel()
    this.props_ = []
    this.dirs_ = []
    this.imageCapture_ = null
    this.photo_ = null
  }

  clearStatus() {
    m.render(document.getElementById('staff_add_status'), null)
  }

  set error(message) {
    m.render(document.getElementById('staff_add_status'), m('.alert.alert-danger', { role: 'alert' }, message))
  }

  set success(message) {
    m.render(document.getElementById('staff_add_status'), m('.alert.alert-success', { role: 'alert' }, message))
  }

  oncreate() {
    this.setupWebcam()

    DirectoryModel.loadAll()
      .then(dirs => {
        this.dirs_ = dirs
        return StaffPropertyModel.loadAll()
      })
      .then(props => {
        this.props_ = props
        props.forEach(prop => {
          if (prop.type === 'directory_entry') {
            const dir = this.dirs_.find(item => item.name === prop.value_directory)
            if (dir && dir.values.length) {
              if (prop.required) {
                this.employee_.setProperty(prop.name, dir.values[0])
              } else {
                dir.values.unshift('')
                this.employee_.setProperty(prop.name, '')
              }
            }
          }
        })
      })
      .catch(err => {
        this.error = `Не удалось загрузить данные: ${err.message}`
      })
  }

  setupWebcam() {
    navigator.mediaDevices.getUserMedia({ video: true })
      .then(stream => {
        document.querySelector('video').srcObject = stream
      })
      .catch(err => {
        this.error = `Ошибка просмотра веб камеры: ${err.message}`
      })
  }

  validate() {
    let valid = true
    for (let prop of this.props_) {
      let ok = true
      const value = this.employee_.getProperty(prop.name)
      if (prop.required && !value) {
        ok = false
      }

      if (prop.type === 'directory_entry' && prop.required && value) {
        const dir = this.dirs_.find(dir => dir.name === prop.value_directory)
        if (dir && dir.values.find(item => item === value) === undefined) {
          ok = false
        }
      }

      if (prop.type === 'integer' && value) {
        const int = parseInt(value)
        if (Number.isNaN(int) || int === null) {
          ok = false
        } else {
          this.employee_.setProperty(prop.name, int)
        }
      }

      if (!ok) {
        document.getElementById(prop.id).classList.add('is-invalid')
        valid = false
      }
    }

    return valid
  }

  createEmployee() {
    this.clearStatus()
    if (!this.validate()) { return }
    this.employee_.create()
      .then(() => {
        this.success = m(
          `a[href=/staff/${this.employee_.uuid}]`,
          { oncreate: m.route.link },
          `Сотрудник ${this.employee_.full_name} успешно добавлен`
        )
        this.employee_ = new StaffModel()
      })
      .catch(err => {
        this.error = `Ошибка при добавлении нового сотрудника: ${err.message}`
      })
  }

  createPropField(prop) {
    if (prop.type === 'directory_entry') {
      let dir = this.dirs_.find(item => item.name === prop.value_directory)
      if (!dir) {
        dir = { values: [] }
      }
      return m('.form-group', [
        m('label', { for: prop.id }, prop.required ? m('span.text', `${prop.display_name} `, m('sup', m('i.fa.fa-asterisk.text-danger'))) : prop.display_name),
        m('select.form-control', {
          id: prop.id,
          value: this.employee_.getProperty(prop.name),
          oninput: m.withAttr('value', value => {
            if (value === '') {
              this.employee_.deleteProperty(prop.name)
            } else {
              this.employee_.setProperty(prop.name, value)
            }
          })
        }, [
          dir.values.map(value => {
            return m('option', {
              key: `dir_value_${value}`,
              value: value,
              selected: this.employee_.getProperty(prop.name) === value
            }, value)
          })
        ])
      ])
    } else {
      return m('.form-group', { key: prop.id }, [
        m('label', { for: prop.id }, prop.required ? m('span.text', `${prop.display_name} `, m('sup', m('i.fa.fa-asterisk.text-danger'))) : prop.display_name),
        m(`input.form-control#${prop.id}`, {
          type: 'text',
          value: this.employee_.getProperty(prop.name),
          placeholder: prop.required ? 'Обязательно для заполнения' : 'Необязатльно для заполнения',
          oninput: m.withAttr('value', value => {
            document.getElementById(prop.id).classList.remove('is-invalid')
            if (value === '') {
              this.employee_.deleteProperty(prop.name)
            } else {
              this.employee_.setProperty(prop.name, value)
            }
          })
        }),
        prop.type === 'integer' ?
          m('.invalid-feedback', `Введите число`)
          : m('.invalid-feedback', `Необходимо заполнить поле "${prop.display_name}"`)
      ])
    }
  }

  createWebcamView() {
    return [
      m('br'),
      m('video#webcam', { autoplay: true, width: '320px', height: '240px' }, 'Видео недоступно'),
      m('button.btn.btn-outline-dark.btn-block.mx-auto', { onclick: () => { this.takePhoto() }, style: 'max-width: 320px' }, m('i.fa.fa-camera'))
    ]
  }

  takePhoto() {
    const canvas = document.querySelector('canvas')
    const ctx = canvas.getContext('2d')
    ctx.drawImage(document.getElementById('webcam'), 0, 0, 320, 240)
    document.getElementById('photo').setAttribute('src', canvas.toDataURL('image/jpeg', 0.7))

    const container = document.getElementById('photo_container')
    m.render(container, null)
    document.getElementById('retake_btn').removeAttribute('style')

    this.photo_ = canvas.toDataURL('image/jpeg', 0.7)
  }

  clearPhoto() {
    this.photo_ = null
    document.getElementById('photo').removeAttribute('src')
    document.getElementById('retake_btn').setAttribute('style', 'display: none')
    const container = document.getElementById('photo_container')
    m.render(container, this.createWebcamView())
    this.setupWebcam()
  }

  view() {
    return m('staff_add', [
      m('h3.text-center', 'Добавить нового сотрудника'),
      m('#staff_add_status'),

      m('.row', [
        // Col 1
        m('.col-sm-3.text-center', { style: 'min-width: 330px;' }, [
          m("canvas", { width: 320, height: 240, style: 'display: none' }),
          m('h4', 'Фото сотрудника'),
          m('#staff_photo_status'),
          m('#photo_container', [
            this.createWebcamView()
          ]),
          m('br'),
          m('img#photo.mb-1'),
          m('.#retake_btn', { style: 'display: none' }, [
            m('button.btn.btn-outline-dark.btn-block.mx-auto', { onclick: () => { this.clearPhoto() }, style: 'max-width: 320px' }, m('i.fa.fa-repeat'))
          ]),
        ]),
        // Col 2
        m('.col-sm-9', { style: 'max-width: 1080px;' }, [
          m('.form-group', [
            m('label#uuid', { for: 'uuid' }, 'ID'),
            m('input.form-control', {
              type: 'text',
              readonly: true,
              value: this.employee_.uuid
            }),
          ]),
          this.props_.map(prop => {
            return this.createPropField(prop)
          }),

          m('button.btn.btn-outline-dark', {
            type: 'button',
            onclick: () => { this.createEmployee() }
          }, 'Добавить')
        ])
      ])
    ])
  }
}
