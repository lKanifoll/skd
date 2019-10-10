'use strict'
import m from 'mithril'
import StaffPropertiesModel from '../../models/staff-property'
import StaffModel from '../../models/staff'
import DirectoryModel from '../../models/directory'
import Status from '../status'
import genUuid from 'uuid/v1'

export default class StaffImport {
  constructor() {
    this.format_ = 'CSV'
    this.file_ = null
    this.loading_ = false
    this.delimeter_ = ';'
    this.status_ = new Status()
    this.importData_ = []
    this.importCols_ = []

    this.props_ = []
    this.dirs_ = []
    this.uuidMapping_ = -1
    this.generateUuid_ = true
    this.checkSn_ = true
    this.progress_ = 0
    this.replacePresent_ = true
    this.appendDicts_ = true
    this.skipHeader_ = true
  }

  oncreate() {
    m.mount(document.getElementById('staff_import_status', ), this.status_)
    DirectoryModel.loadAll()
      .then(dirs => {
        this.dirs_ = dirs
        return StaffPropertiesModel.loadAll()
      })
      .then(props => {
        this.props_ = props
        this.props_.forEach(prop => {
          if (prop.type === 'directory_entry') {
            const dir = this.dirs_.find(dir => dir.name === prop.value_directory)
            if (!dir) { return }
            prop.import_default = dir.values.length && prop.required ? dir.values[0] : ''
          }
          prop.mapping = -1
        })
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/staff/import' }) }
        this.status_.error = `Ошибка при загрузке данных: ${err.message}`
      })
  }

  readImportFile() {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onloadend = event => resolve(event.target.result)
      reader.onerror = () => reject(reader.error)
      reader.readAsText(this.file_)
    })
  }

  async onUpload() {
    if (!this.file_) { return }

    this.loading_ = true
    try {
      const data = await this.readImportFile()
      if (this.format_ === 'JSON') { this.importData_ = JSON.parse(data) }
      else {
        const header = data.split('\n', 1)[0]
        this.importCols_ = header.split(this.delimeter_)
        this.uuidMapping_ = this.importCols_.length ? 0 : -1
        for (let i = 0; i < this.importCols_.length - 1 && i < this.props_.length; ++i) {
          this.props_[i].mapping = i + 1
        }
        this.importData_ = data.split('\n').filter(line => line.length)
      }
    } catch (err) {
      this.status_.error = `Ошибка при загрузке файла импорта: ${err.message}`
    }

    this.loading_ = false
    m.redraw()
  }

  validateDefaultParams() {
    let valid = true
    for (let prop of this.props_) {
      if (prop.default) { continue }

      let ok = true
      const value = prop.import_default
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
          prop.import_default = int
        }
      }

      if (!ok) {
        const element = document.getElementById(prop.id)
        if (element) { element.classList.add('is-invalid') }
        valid = false
      }
    }

    return valid
  }

  async importEmployee(employee) {
    try {
      await employee.create()
      return true
    } catch (err) {
      if (err.status === 409) { return false }
      throw err
    }
  }

  async onImport() {
    if (!this.validateDefaultParams()) { return }
    this.status_.clear()

    this.progress_ = 1

    try {
      if (this.format_ === 'JSON') {
        // let imported = 0

        return
      }

      // Invalid UUID configuration
      if (!this.generateUuid_ && this.uuidMapping_ === -1) { return }

      let imported = 0

      // CSV
      for (let i = this.skipHeader_ ? 1 : 0; i < this.importData_.length; ++i) {
        const employee = new StaffModel()
        const params = this.importData_[i].split(this.delimeter_)

        // UUID
        employee.uuid = this.generateUuid_ ? genUuid() : params[this.uuidMapping_]
        // Dynamic props
        for (let prop of this.props_) {
          if (prop.mapping > -1) {
            let value = params[prop.mapping]
            switch (prop.type) {
              case 'directory_entry': value = await this.handleDictProp(prop, value); break
              case 'integer': value = parseInt(value); if (value === null || Number.isNaN(value)) { value = '' }; break
            }

            if (value === '') { value = prop.import_default }

            employee.setProperty(prop.name, value)
          }
          else { employee.setProperty(prop.name, prop.import_default) }
        }

        if (await this.importEmployee(employee)) { ++imported }
        this.progress_ = Math.round(i*100/this.importData_.length) || 1
      }

      this.progress_ = 100
      this.status_.success = `Успешно импротировано человек: ${imported}`
    } catch (err) {
      this.status_.error = `Ошибка во время импрота ${err.message}`
    }

    m.redraw()
  }

  async handleDictProp(prop, value) {
    if (value === '' || value === null || value === undefined) { return prop.import_default }

    if (prop.type === 'directory_entry') {
      const dir = this.dirs_.find(dir => dir.name === prop.value_directory)
      if (!dir) { return prop.import_default }

      // Have value in dictionary
      if (dir.values.find(item => item === value)) {
        return value
      }

      // Append value to dictionary
      if (this.appendDicts_) {
        if (dir.value_type === 'integer') {
          value = parseInt(value, 10)
          if (value === null || Number.isNaN(value)) { return prop.import_default }
        }
        dir.values.push(value)
        await dir.save()
        return value
      }

      return prop.import_default
    }
  }

  createPropInput(prop) {
    if (prop.type === 'directory_entry') {
      let dir = this.dirs_.find(item => item.name === prop.value_directory)
      if (!dir) { dir = { values: [] } }
      return m('.input-group.mb-1', { key: prop.id }, [
        m('.input-group-prepend', m('span.input-group-text', { for: prop.id }, prop.required ? m('span.text', `${prop.display_name} `, m('sup', m('i.fa.fa-asterisk.text-danger'))) : prop.display_name)),
        m('select.custom-select#' + prop.id, {
          value: prop.import_default,
          required: prop.required,
          oninput: event => {
            if (event.target.value === '') { prop.import_default = ''}
            else { prop.import_default = event.target.value }
            event.target.classList.remove('is-invalid')
          }
        }, [
          prop.required ? null : m('option', { value: '', selected: prop.import_default === '' }),
          dir.values.map(value => {
            return m('option', {
              key: `dir_value_${value}`,
              value: value,
              selected: prop.import_default === value
            }, value)
          })
        ])
      ])
    } else {
      return m('.input-group.mb-1', { key: prop.id }, [
        m('.input-group-prepend', m('span.input-group-text', { for: prop.id }, prop.required ? m('span.text', `${prop.display_name} `, m('sup', m('i.fa.fa-asterisk.text-danger'))) : prop.display_name)),
        m(`input.form-control#${prop.id}`, {
          type: 'text',
          required: prop.required,
          value: prop.import_default,
          placeholder: prop.required ? 'Обязательно для заполнения' : 'Необязатльно для заполнения',
          oninput: event => {
            if (event.target.value === '') {
              prop.import_default = ''
            } else {
              prop.import_default = event.target.value
            }
            event.target.classList.remove('is-invalid')
          }
        }),
        prop.type === 'integer' ?
          m('.invalid-feedback', `Введите число`)
          : m('.invalid-feedback', `Необходимо заполнить поле "${prop.display_name}"`)
      ])
    }
  }

  createParamsConfig() {
    return m('.mb-4', [
      // Default parameters values
      m('h5.card-title', 'Параметры по-умолчанию (если значение не указано либо неверно)'),
      this.props_.map(prop => prop.default ? null : this.createPropInput(prop)),
      m('.card-subtitle.mt-2.text-muted', 'Действия со справочниками'),
      m('.input-group.mt-2', [
        m('.input-group-prepend', m('span.input-group-text', 'Обработка новых занчений')),
        m('select.custom-select', {
          value: this.appendDicts_,
          oninput: m.withAttr('value', value => this.appendDicts_ = value === 'true')
        }, [
          m('option', { value: true, selected: this.appendDicts_ }, 'Добавлять новые значения'),
          m('option', { value: false, selected: !this.appendDicts_ }, 'Заменять значениями по-умолчанию')
        ])
      ]),

      // Parameters accordance
      m('h5.card-title.mt-4', 'Соответствие параметров'),

      // UUID
      m('.input-group.mb-1', [
        m('.input-group-prepend', [
          m('span.input-group-text', 'UUID', m('sup', m('i.fa.fa-asterisk.ml-1.text-danger'))),
          m('span.input-group-text', [
            m('.custom-control.custom-checkbox', [
              m('input.custom-control-input', {
                type: 'checkbox',
                checked: this.generateUuid_
              }),
              m('label.custom-control-label', { onclick: () => this.generateUuid_ = !this.generateUuid_ }, 'Генерировать автоматически')
            ])
          ])
        ]),
        m('select.custom-select', {
          value: this.uuidMapping_,
          disabled: this.generateUuid_,
          class: this.uuidMapping_ === -1 && !this.generateUuid_ ? 'is-invalid' : '',
          oninput: event => this.uuidMapping_ = parseInt(event.target.value, 10)
        }, [
          m('option', { value: -1, selected: this.uuidMapping_ === -1 }),
          this.importCols_.map((col, idx) => m('option', { value: idx, selected: this.uuidMapping_ === idx }, col + ' (поле ' + (idx+1) + ')'))
        ])
      ]),

      // Staff properties
      this.props_.map(prop => {
        return m('.input-group.mb-1', { key: prop.name }, [
          m('.input-group-prepend', m('span.input-group-text', [
            prop.display_name,
            prop.required ? m('sup', m('i.fa.fa-asterisk.ml-1.text-danger')) : null
          ])),
          m('select.custom-select', {
            value: prop.mapping,
            oninput: m.withAttr('value', value => prop.mapping = parseInt(value, 10))
          }, [
            m('option', { value: -1, selected: prop.mapping === -1 }),
            this.importCols_.map((col, idx) => m('option', { value: idx, selected: prop.mapping === idx }, col + ' (поле ' + (idx+1) + ')'))
          ])
        ])
      }),

      // Duplicates
      m('h5.card-title.mt-4', 'Анализ дубликатов'),
      // Replace duplicates data
      m('.custom-control.custom-checkbox.mb-1', [
        m('input.custom-control-input', { type: 'checkbox', checked: this.replacePresent_ }),
        m('label.custom-control-label', { onclick: () => { this.replacePresent_ = !this.replacePresent_ } }, 'Заменять существующие')
      ]),
      // Surname and name
      m('.custom-control.custom-checkbox.mb-1', [
        m('input.custom-control-input', { type: 'checkbox', checked: this.checkSn_ }),
        m('label.custom-control-label', { onclick: () => { this.checkSn_ = !this.checkSn_ } }, 'По фамилии и имени')
      ]),
      // Property
      m('select.custom-select', {
        style: { width: 'auto' },
        value: this.checkProp_ ? this.checkProp_.name : '',
        oninput: m.withAttr('value', value => {
          if (!value) { this.checkProp_ = null }
          else { this.checkProp_ = this.props_.find(prop => prop.name === value) }
        })
      }, [
        m('option', { value: '', selected: this.checkProp_ === null }),
        this.props_.map(prop => {
          if (prop.default) { return null }
          return m('option', { key: prop.name, selected: this.checkProp_ === prop, value: prop.name }, `По параметру "${prop.display_name}"`)
        })
      ])
    ]) // mb-4
  }

  view() {
    return m('staff_import', [
      m('#staff_import_status'),
      m('nav.navbar.navbar-light.bg-light.mb-4.shadow', [
        m('form.form-inline.mt-2', { onsubmit: event => { event.preventDefault(); this.onUpload() } }, [

          // Select format
          m('select.custom-select.mr-2.mb-2', {
            value: this.format_,
            oninput: m.withAttr('value', value => this.format_ = value)
          }, [
            m('option', { value: 'CSV', selected: this.format_ === 'CSV' }, 'В формате CSV'),
            m('option', { value: 'JSON', selected: this.format_ === 'JSON' }, 'В формате JSON'),
          ]),

          this.format_ === 'CSV' ?
            // Choose delitmeter
            m('select.custom-select.mr-2.mb-2', {
              value: this.delimeter_,
              oninput: m.withAttr('value', value => this.delimeter_ = value)
            }, [
              m('option', { value: ';', selected: this.delimeter_ === ';' }, 'разделитель ";"'),
              m('option', { value: ',', selected: this.delimeter_ === ',' }, 'разделитель ","'),
              m('option', { value: '\t', selected: this.delimeter_ === '\t' }, 'разделитель табуляция')
            ]) : null,

          // Browse file
          m('.input-group.mr-2.mb-2', { style: 'width: 500px' }, [
            m('.custom-file', [
              m('input.custom-file-input#import_file_input', {
                type: 'file',
                accept: this.format_ === 'JSON' ? '.json' : '.csv',
                disabled: this.loading_,
                onchange: m.withAttr('files', files => files.length ? this.file_ = files[0] : this.file_ = null)
              }),
              m('label.custom-file-label', {
                for: 'import_file_input',
                'data-browse': 'Выбрать файл импорта',
                style: 'justify-content: left'
              }, this.file_ ? this.file_.name : 'Файл импорта не выбран')
            ])
          ]),

          m('button.btn.btn-outline-dark.mb-2', { type: 'submit', disabled: !this.file_ || this.loading_ }, 'Проанализировать данные')
        ]) // form
      ]), // nav

      // Parameters card
      m('.card.shadow', [
        m('form.card-body', { onsubmit: event => { event.preventDefault(); this.onImport() } }, [
          this.format_ === 'CSV' ? this.createParamsConfig() : null,

          // Progress bar
          this.progress_ ?
            m('.progress.mb-4', [
              m('.progress-bar.progress-bar-striped', {
                role: 'progressbar',
                style: `width: ${this.progress_}%`,
                class: this.progress_ >= 100 ? 'bg-success' : 'progress-bar-animated'
              }, `${this.progress_}%`)
            ]) : null,

          m('.form-inline', [
            this.format_ === 'CSV' ?
              m('.custom-control.custom-checkbox.mr-2', [
                m('input.custom-control-input', { type: 'checkbox', checked: this.skipHeader_ }),
                m('label.custom-control-label', { onclick: () => { this.skipHeader_ = !this.skipHeader_ } }, 'Пропустить заголовок')
              ]) : null,
            m('button.btn.btn-outline-dark', { type: 'submit', disabled: this.loading_ || !this.importData_.length }, 'Импротировать')
          ])
        ]) // card-body
      ]) // card
    ])
  }
}
