'use strict'
import m from 'mithril'
import DirectoryModel from '../models/directory'
import genUuid from 'uuid/v1'

export default class DirectoryEdit {
  constructor(vnode) {
    this.dir_ = vnode.attrs.dir || new DirectoryModel()
    this.onSave_ = vnode.attrs.on_save_cb || (() => {})
    this.onCancel_ = vnode.attrs.on_cancel_cb || (() => {})
    this.editForm_ = vnode.attrs.edit_form || false
    this.id_ = genUuid()
  }

  view() {
    return m('form.card.mb-4', {
      class: this.editForm_ ? 'shadow-lg' : '',
      onsubmit: event => { event.preventDefault(); if (this.validate()) { this.onSave_() } }
    }, [
      m('.card-header.h5', this.editForm_ ? this.dir_.name : 'Создать новый справочник'),
      m('.card-body', [
        m('.form-group', [
          m('label', { for: `${this.id_}_dir_name` }, 'Название'),
          m(`input.form-control#${this.id_}_dir_name`, {
            placeholder: 'Введите название',
            value: this.dir_.name,
            oninput: event => {
              this.dir_.name = event.target.value
              if (this.dir_.name) {
                event.target.classList.remove('is-invalid')
                event.target.classList.add('is-valid')
              } else {
                event.target.classList.add('is-invalid')
                event.target.classList.remove('is-valid')
              }
            }
          }),
          m('.invalid-feedback', 'Должно быть указано имя'),
        ]),
        m('.form-group', [
          m('label', { for: `${this.id_}_dir_value_type` }, 'Тип значений'),
          m(`select.custom-select#${this.id_}_dir_value_type`,
          {
            value: this.dir_.value_type,
            oninput: m.withAttr('value', value => this.dir_.value_type = value)
          }, [
            m('option', { value: 'string', selected: this.dir_.value_type === 'string' }, 'Строка'),
            m('option', { value: 'integer', selected: this.dir_.value_type === 'integer' }, 'Целое число')
          ])
        ]),
        m(`#${this.id_}_dir_load_from_file_container`, this.createFileInput()),
        m(`#${this.id_}_dir_values_container`, this.createValuesInput()),
        this.createButtons()
      ])
    ])
  }

  createButtons() {
    if (this.editForm_) {
      return [
        m('.float-right.mb-2', [
          m('button.btn.btn-outline-success.mr-2', { type: 'submit' }, m('i.fa.fa-save')),
          m('button.btn.btn-outline-dark', { type: 'button', onclick: () => { this.onCancel_() } }, m('i.fa.fa-times'))
        ])
      ]
    } else {
      return m('button.btn.btn-outline-dark', {
        type: 'submit',
        onclick: () => { if (this.validate()) { this.onSave_() } }
      }, 'Создать')
    }
  }

  createFileInput() {
    return m('.custom-file.mb-3', [
      m(`input#${this.id_}_dir_load_from_file.custom-file-input`, { type: 'file', onchange: m.withAttr('files', files => {
        if (files.length) {
          const reader = new FileReader()
          reader.onload = event => {
            Array.prototype.push.apply(this.dir_.values, event.target.result.split('\n'))
            m.render(document.getElementById(`${this.id_}_dir_values_container`), this.createValuesInput())
          }
          reader.readAsText(files[0], 'utf-8')

          const e = document.getElementById(`${this.id_}_dir_load_from_file_container`)
          m.render(e, null)
          m.render(e, this.createFileInput())
        }
      }) }),
      m('label.custom-file-label', { for: `${this.id_}_dir_load_from_file` }, 'Загрузить из файла'),
    ])
  }

  createValuesInput() {
    return m('.form-group', [
      m('label', { for: `${this.id_}_dir_values` }, 'Значения'),
      m(`textarea.form-control#${this.id_}_dir_values`, {
        rows: 10,
        placeholder: 'Введите значения: каждое значение с новой строки',
        value: this.dir_.values.join('\n'),
        oninput: event => {
          this.dir_.values = event.target.value.split('\n'),
          event.target.classList.remove('is-invalid')
        }
      }),
      m('.invalid-feedback', 'Значения могут быть только числовыми')
    ])
  }

  validate() {
    this.dir_.values = this.dir_.values.filter(value => value.length)

    let ok = true
    if (!this.dir_.name) {
      document.getElementById(`${this.id_}_dir_name`).classList.add('is-invalid')
      ok = false
    }

    if (this.dir_.value_type === 'integer') {
      for (let value of this.dir_.values) {
        const number = parseInt(value, 10)
        if (Number.isNaN(number) || number === null) {
          document.getElementById(`${this.id_}_dir_values`).classList.add('is-invalid')
          ok = false
          break;
        }
      }
    }

    for (let i = 0; i < this.dir_.values.length; ++i) {
      this.dir_.values[i] = this.dir_.values[i].replace(/\t/g, ' ').trim().replace(/\s{2,}/g)
    }

    return ok
  }
}
