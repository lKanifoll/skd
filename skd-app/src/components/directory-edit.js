import m from 'mithril'
import { v1 as genUuid } from 'uuid'
import DirectoryModel from '../models/directory'

export default class DirectoryEdit {
  constructor() {
    this.dir_ = new DirectoryModel()
    this.dirs_ = []
    this.onSave_ = () => {}
    this.onCancel_ = () => {}
    this.editForm_ = false
    this.id_ = genUuid()
    this.encoding_ = 'UTF-8'
    this.invalidInputText = ''
    this.validName = true
  }

  oninit(vnode) {
    this.dir_ = vnode.attrs.dir || new DirectoryModel()
    this.dirs_ = vnode.attrs.dirs || []
    this.onSave_ = vnode.attrs.on_save_cb || (() => {})
    this.onCancel_ = vnode.attrs.on_cancel_cb || (() => {})
    this.editForm_ = vnode.attrs.edit_form || false
    this.prevName = this.dir_.name
    this.dirsFrozen = JSON.parse(JSON.stringify(this.dirs_))
  }

  onupdate(vnode) {
    if (vnode.attrs.dir !== this.dir_ || vnode.attrs.dirs !== this.dirs_) {
      this.oninit(vnode)
      m.redraw()
    }
  }

  createButtons() {
    if (this.editForm_) {
      return [
        m('.float-right.mb-2', [
          m('button.btn.btn-outline-success.mr-2', { type: 'submit', disabled: !this.validName }, m('i.far.fa-save')),
          m('button.btn.btn-outline-dark', { type: 'button', onclick: () => { this.onCancel_() } }, m('i.fa.fa-times'))
        ])
      ]
    }

    return m('.float-right.mb-2', m('button.btn.btn-outline-success', {
      type: 'submit',
    }, m('i.fa.fa-plus')))
  }

  createFileInput() {
    return m('.custom-file.mb-3', [
      m(`input#${this.id_}_dir_load_from_file.custom-file-input`, {
        type: 'file',
        accept: '.txt',
        onchange: event => {
          const files = event.target.files
          if (files.length) {
            const reader = new FileReader()
            reader.onload = revent => {
              Array.prototype.push.apply(this.dir_.values, revent.target.result.split('\n'))
              this.dir_.values.forEach((str, ind) => {
                this.dir_.values[ind] = str.replaceAll(/[^a-zа-яё!@#$%^&*()_+=\-.,0-9]/gi, ' ').replace(/\s+/g, ' ').trim()
              })
              this.dir_.values = this.dir_.values.filter(el => !!el)
              m.render(document.getElementById(`${this.id_}_dir_values_container`), this.createValuesInput())
            }
            reader.readAsText(files[0], this.encoding_)

            const e = document.getElementById(`${this.id_}_dir_load_from_file_container`)
            m.render(e, null)
            m.render(e, this.createFileInput())
          }
        }
      }),
      m('label.custom-file-label', { for: `${this.id_}_dir_load_from_file`, 'data-browse': 'Выбрать файл словаря' }, 'Загрузить из файла'),
    ])
  }

  createValuesInput() {
    return m('.form-group', [
      m('label', { for: `${this.id_}_dir_values` }, 'Значения'),
      m(`textarea.form-control#${this.id_}_dir_values`, {
        rows: 8,
        placeholder: 'Введите значения: каждое значение с новой строки',
        value: this.dir_.values.join('\n'),
        oninput: event => {
          this.dir_.values = event.target.value.split('\n')
          event.target.classList.remove('is-invalid')
        }
      }),
      m('.invalid-feedback', this.invalidInputText),
    ])
  }

  validate() {
    this.dir_.values = this.dir_.values.map(value => String(value)).filter(value => value.length)

    let ok = true
    if (!this.dir_.name) {
      document.getElementById(`${this.id_}_dir_name`).classList.add('is-invalid')
      ok = false
    }

    if (this.dir_.value_type === 'integer') {
      for (const value of this.dir_.values) {
        const number = Number.parseInt(value, 10)
        if (Number.isNaN(number) || number === null) {
          this.invalidInputText = 'Значения могут быть только числовыми'
          document.getElementById(`${this.id_}_dir_values`).classList.add('is-invalid')
          ok = false
          break
        }
      }
    }

    if (this.dir_.values.length > 2000) {
      ok = false
      this.invalidInputText = 'Максимальное количество записей 2000'
      document.getElementById(`${this.id_}_dir_values`).classList.add('is-invalid')
    } else {
      for (let i = 0; i < this.dir_.values.length; ++i) {
        this.dir_.values[i] = this.dir_.values[i].replace(/\t/g, ' ').trim().replace(/\s{2,}/g)
      }
    }

    return ok
  }

  view() {
    return m('form.card.card-directory.mb-4', {
      class: this.editForm_ ? 'shadow-lg' : 'shadow-lg',
      style: this.editForm_ ? '' : 'max-width: 540px',
      onsubmit: event => { event.preventDefault(); if (this.validate()) { this.onSave_() } }
    }, [
      m('.card-header', m('.directory-title.info-oversize.slide', m('span', this.editForm_ ? this.dir_.name : 'Создать новый справочник'))),
      m('.card-body', [
        // Name
        m('.form-group', [
          m('label', { for: `${this.id_}_dir_name` }, 'Название'),
          m(`input.form-control#${this.id_}_dir_name`, {
            placeholder: 'Введите название',
            value: this.dir_.name,
            oninput: event => {
              this.dir_.name = event.target.value
              if (this.editForm_) {
                if ((this.prevName === this.dir_.name) || (this.dir_.name && (this.dirsFrozen.find(dir => dir.data_.name === this.dir_.name) === undefined))) {
                  this.validName = true
                  event.target.classList.remove('is-invalid')
                  event.target.classList.add('is-valid')
                } else {
                  this.validName = false
                  event.target.classList.add('is-invalid')
                  event.target.classList.remove('is-valid')
                }
              } else if (this.dir_.name && this.dirs_.find(dir => dir.name === this.dir_.name) === undefined) {
                event.target.classList.remove('is-invalid')
                event.target.classList.add('is-valid')
              } else {
                event.target.classList.add('is-invalid')
                event.target.classList.remove('is-valid')
              }
            }
          }),
          m('.invalid-feedback', 'Должно быть указано уникальное имя'),
        ]),

        // Values type
        m('.form-group', [
          m('label', { for: `${this.id_}_dir_value_type` }, 'Тип значений'),
          m(`select.custom-select#${this.id_}_dir_value_type`, {
            value: this.dir_.value_type,
            oninput: event => { this.dir_.value_type = event.target.value }
          }, [
            m('option', { value: 'string', selected: this.dir_.value_type === 'string' }, 'Строка'),
            m('option', { value: 'integer', selected: this.dir_.value_type === 'integer' }, 'Целое число')
          ])
        ]),

        // File encoding
        m('.form-group', [
          m('label', { for: `${this.id_}_file_encoding` }, 'Кодировка файла'),
          m(`select.custom-select#${this.id_}_file_encoding`, {
            value: this.encoding_,
            oninput: event => { this.encoding_ = event.target.value }
          }, [
            m('option', { value: 'UTF-8', selected: this.encoding_ === 'UTF-8' }, 'UTF-8'),
            m('option', { value: 'CP1251', selected: this.encoding_ === 'CP1251' }, 'CP1251')
          ])
        ]),

        m(`#${this.id_}_dir_load_from_file_container`, this.createFileInput()),

        m(`#${this.id_}_dir_values_container`, this.createValuesInput()),
        this.createButtons()
      ]) // card-body
    ]) // form.card
  }
}
