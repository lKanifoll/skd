'use strict'
import m from 'mithril'
import Status from '../status'
import CardModel from '../../models/card'
import Papa from 'papaparse'
import { DateTime } from 'luxon'
import ExpireTimePicker from '../date-time/expire-time-picker'

export default class CardImport {
  constructor() {
    this.format_ = 'CSV'
    this.file_ = null
    this.loading_ = false
    this.status_ = new Status()
    this.progress_ = 0
    this.replacePresent_ = true
    this.importCols_ = []
    this.params_ = []
    this.importData_ = []
    this.delimeter_ = ';'
    this.stop_ = false
    this.encoding_ = 'UTF-8'
    this.skipHeader_ = true
  }

  oninit() {
    this.params_ = {
      code: {
        display_name: 'Код',
        mapping: -1
      },
      privilege: {
        display_name: 'Уровень привилегий',
        mapping: -1,
        default: 1
      },
      disposable: {
        display_name: 'Тип',
        mapping: -1,
        default: false
      },
      expire: {
        display_name: 'Время действия',
        mapping: -1,
        default: DateTime.local().plus({ years: 1 }).endOf('day').toMillis()
      },
      comment: {
        display_name: 'Описание',
        mapping: -1,
        default: `Импортирована ${DateTime.local().toFormat('dd.MM.yyyy в HH:mm')}`
      }
    }
  }

  oncreate() {
    this.stop_ = false
    m.mount(document.getElementById('card_import_status'), this.status_)
  }

  onremove() {
    this.stop_ = true
    m.mount(document.getElementById('card_import_status'), null)
  }

  readImportFile() {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onloadend = event => resolve(event.target.result)
      reader.onerror = () => reject(reader.error)
      reader.readAsText(this.file_, this.encoding_)
    })
  }

  async importCard(card) {
    let imported = false
    try {
      await card.create()
      imported = true
    } catch (err) {
      if (err.status === 409) {
        if (this.replacePresent_) {
          const old = await CardModel.load(card.code)
          card.user_uuid = old.user_uuid
          await card.save()
          card.replaced = true
          imported = true
        }
        return imported
      }
      throw err
    }

    return imported
  }

  async onUpload() {
    if (!this.file_) { return }

    this.loading_ = true
    try {
      let data = await this.readImportFile()
      if (this.format_ === 'JSON') {
        this.importData_ = JSON.parse(data)
      } else {
        this.importData_ = Papa.parse(data, { delimeter: this.delimeter_, skipEmptyLines: true }).data
        this.importCols_ = this.importData_[0]
        const paramsKeys = Object.keys(this.params_)
        for (let i = 0; i < this.importCols_.length && i < paramsKeys.length; ++i) {
          this.params_[paramsKeys[i]].mapping = i
        }
      }
    } catch (err) {
      this.status_.error = `Ошибка при чтении файла импорта: ${err.message}`
    }
    this.loading_ = false
    m.redraw()
  }

  async onImport() {
    // Validate default parameters
    if (Number.isNaN(parseInt(this.params_.privilege.default, 10))) { return }
    this.status_.clear()

    this.loading_ = true
    let imported = 0
    let replaced = 0
    this.progress_ = 1

    try {
      if (this.format_ === 'JSON') {
        for(let i = 0; i < this.importData_.length; ++i) {
          const card = new CardModel(this.importData_[i])
          if (await this.importCard(card)) { ++imported }
          if (card.replaced) { ++replaced }
          this.progress_ = Math.round(i*100/this.importData_.length) || 1
          m.redraw()
          if (this.stop_) { return }
        }
      } else {
        for (let i = this.skipHeader_ ? 1 : 0; i < this.importData_.length; ++i) {
          const data = this.importData_[i]
          const card = new CardModel()

          for (const key in this.params_) {
            let param = this.params_[key]
            if(key === 'expire') continue
            if (param.mapping > -1) { card[key] = data[param.mapping] }
            else { card[key] = param.default }
          }

          const expireDate = DateTime.fromFormat(data[this.params_.expire.mapping], 'dd.MM.yyyy HH:mm:ss');
          if (expireDate.isValid) {
            card.expire = expireDate.ts;
          } else {
            card.expire = this.params_.expire.default
          }

          const dispMapping = this.params_.disposable.mapping
          if (dispMapping > -1) { card.disposable = !(data[dispMapping] === 'false' || data[dispMapping] === '') }
          if (!card.code) { continue }
          if (card.privilege === null) { card.privilege = this.params_.privilege.default }
          if (!card.comment) { card.comment = this.params_.comment.default }

          if (await this.importCard(card)) { ++imported }
          if (card.replaced) { ++replaced }
          this.progress_ = Math.round(i*100/this.importData_.length) || 1
          m.redraw()
          if (this.stop_) { return }
        }
      }
      this.progress_ = 100
      this.status_.success = `Успешно импортировано карт: ${imported}, из них заменено: ${replaced}`
    } catch (err) {
      this.status_.error = `Ошибка во время импорта: ${err.message}`
    }

    this.loading_ = false
  }

  createParamsConfig() {
    return m('.mb-2', [
      // Default parameters values
      m('h5.card-title', 'Параметры по-умолчанию (если значение не указано либо неверно)'),

      // Privilege
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('span.input-group-text', 'Уровень привилегий')),
        m('input.form-control', {
          type: 'text',
          placeholder: 'Укажите уровень привилегий',
          value: this.params_.privilege.default,
          disabled: this.loading_,
          oninput: event => {
             const value = parseInt(event.target.value, 10)
             if (Number.isNaN(value)) {
               this.params_.privilege.default = event.target.value
               event.target.classList.add('is-invalid')
             } else {
               this.params_.privilege.default = value
               event.target.classList.remove('is-invalid')
             }
          }
        }),
        m('.invalid-feedback', 'Введите целое число')
      ]),

      // Disposable
      m('.input-group.mb-1', [
        m('input-group-prepend', m('span.input-group-text', 'Тип')),
        m('select.custom-select', {
          value: this.params_.disposable.default,
          oninput: m.withAttr('value', value => this.params_.disposable.default = value === 'true')
        }, [
          m('option', { value: 'false', selected: this.params_.disposable.default }, 'Многоразовая'),
          m('option', { value: 'true', selected: this.params_.disposable.default }, 'Разовая')
        ])
      ]),

      // Expire
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('span.input-group-text', 'Время действия')),
        m(ExpireTimePicker, {
          expire: this.params_.expire.default,
          on_input_cb: expire => this.params_.expire.default = expire
        })
      ]),

      // Comment
      m('.input-group.mb-4', [
        m('.input-group-prepend', m('span.input-group-text', 'Описание')),
        m('input.form-control', {
          type: 'text',
          placeholder: 'Укажите описание карты',
          value: this.params_.comment.default,
          disabled: this.loading_,
          oninput: m.withAttr('value', value => this.params_.comment.default = value)
        })
      ]),

      // Parameters accordance
      m('h5.card-title', 'Соответствие параметров'),
      Object.keys(this.params_).map(key => {
        const param = this.params_[key]

        return m('.input-group.mb-1', { key }, [
          m('.input-group-prepend', m('span.input-group-text', param.display_name)),
          m('select.custom-select', {
            value: param.mapping,
            disabled: this.loading_,
            oninput: m.withAttr('value', value => param.mapping = parseInt(value, 10))
          }, [
            m('option', { value: -1, selected: param.mapping === -1 }),
            this.importCols_.map((col, idx) => m('option', { value: idx, key: col, selected: param.mapping === idx }, col + ' (поле ' + (idx + 1) + ')'))
          ])
        ])
      })
    ])
  }

  view() {
    return m('card_import', [
      m('#card_import_status'),
      m('nav.navbar.navbar-ligth.bg-light.mb-4.shadow', [
        m('form.form-inline.mt-2', { onsubmit: event => { event.preventDefault(); this.onUpload() } }, [

          // Select format
          m('select.custom-select.mr-2.mb-2', {
            value: this.format_,
            disabled: this.loading_,
            oninput: m.withAttr('value', value => { this.format_ = value; this.file_ = null })
          }, [
            m('option', { value: 'CSV', selected: this.format_ === 'CSV' }, 'В формате CSV'),
            m('option', { value: 'JSON', selected: this.format_ === 'JSON' }, 'В формате JSON')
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

          // Choose encoding
          m('select.custom-select.mr-2.mb-2', {
            value: this.encoding_,
            oninput: m.withAttr('value', value => this.encoding_ = value)
          }, [
            m('option', { value: 'UTF-8', selected: this.encoding_ === 'UTF-8' }, 'кодировка UTF-8'),
            m('option', { value: 'CP1251', selected: this.encoding_ === 'CP1251' }, 'кодировка CP1251')
          ]),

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

      m('.card.shadow', { style: 'max-width: 640px' }, [
        m('form.card-body', { onsubmit: event => { event.preventDefault(); this.onImport() } }, [

          this.format_ !== 'JSON' ? this.createParamsConfig() : null,

          // Progress bar
          this.progress_ ?
            m('.progress.mb-2', [
              m('.progress-bar.progress-bar-striped', {
                role: 'progressbar',
                style: `width: ${this.progress_}%`,
                class: this.progress_ >= 100 ? 'bg-success' : 'progress-bar-animated'
              }, `${this.progress_}%`)
            ]) : null,

          m('.form-inline', [
            this.format_ === 'CSV' ?
              m('.custom-control.custom-checkbox.mr-2.my-2', [
                m('input.custom-control-input', { type: 'checkbox', checked: this.skipHeader_ }),
                m('label.custom-control-label', { onclick: () => { this.skipHeader_ = !this.skipHeader_ } }, 'Пропустить заголовок')
              ]) : null,
            m('.custom-control.custom-checkbox.mr-2.my-2', [
              m('input.custom-control-input', {
                type: 'checkbox',
                checked: this.replacePresent_,
                disabled: this.loading_
              }),
              m('label.custom-control-label.my-2', {
                onclick: () => { this.replacePresent_ = !this.replacePresent_ },
                disabled: this.loading_
              }, 'Заменять существующие')
            ]),
            m('button.btn.btn-outline-dark.my-2', {
              type: 'submit',
              disabled: !this.importData_.length || this.loading_
            }, 'Импортировать')
          ])
        ]) // card-body
      ]), // card

    ]) // card_import
  }
}
