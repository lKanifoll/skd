'use strict'
import m from 'mithril'
import Status from '../status'
import CardModel from '../../models/card'
import { DateTime } from 'luxon'

const params = ['code', 'privilege', 'comment']

export default class CardImport {
  constructor() {
    this.format_ = 'JSON'
    this.file_ = null
    this.loading_ = false
    this.status_ = new Status()
    this.progress_ = 0
    this.ignorePresent_ = true
    this.defaultPrivilege_ = '1'
    this.defaultComment_ = ''
  }

  oninit() {
    this.defaultComment_ = `Импортирована ${DateTime.local().toFormat('dd.MM.yyyy в HH:mm')}`
  }

  oncreate() {
    m.mount(document.getElementById('card_import_status'), this.status_)
  }

  onremove() {
    m.mount(document.getElementById('card_import_status'), null)
  }

  readImportFile() {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onloadend = event => resolve(event.target.result)
      reader.onerror = () => reject(reader.error)
      reader.readAsText(this.file_)
    })
  }

  async createCards(cards) {
    let created = 0
    this.progress_ = 1

    for(let i = 0; i < cards.length; ++i) {
      try {
        const card = new CardModel(cards[i])
        await card.create()
        ++created
      } catch (err) {
        if (err.status === 409 && this.ignorePresent_) { continue }
        throw err
      }
      this.progress_ = Math.round(i*100/cards.length) || 1
      m.redraw()
    }

    return created
  }

  async onImport() {
    if (!this.file_) { return }

    this.loading_ = true
    try {
      let data = await this.readImportFile()
      if (this.format_ === 'JSON') {
        const cards = JSON.parse(data)
        const created = await this.createCards(cards)
        this.status_.success = `Успешно добавлено карт: ${created}`
      } else {

      }
    } catch (err) {
      this.status_.error = `Ошибка при чтении файла импорта: ${err.message}`
    }
    this.loading_ = false
    m.redraw()
  }

  createImportTable() {

  }

  view() {
    return m('card_import', [
      m('#card_import_status'),
      m('nav.navbar.navbar-ligth.bg-light.mb-4', [
        m('form.form-inline.my-2', { onsubmit: event => { event.preventDefault(); this.onImport() } }, [

          // Select format
          m('select.custom-select.mr-2', {
            value: this.format_,
            disabled: this.loading_,
            oninput: m.withAttr('value', value => this.format_ = value)
          }, [
            m('option', { value: 'JSON', selected: this.format_ === 'JSON' }, 'В формате JSON'),
            m('option', { value: 'CSV', selected: this.format_ === 'CSV' }, 'В формате CSV')
          ]),

          // Browse file
          m('.input-group.mr-2', { style: 'width: 500px' }, [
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

          m('.custom-control.custom-checkbox.mr-2', [
            m('input.custom-control-input', {
              type: 'checkbox',
              checked: this.ignorePresent_,
              disabled: this.loading_
            }),
            m('label.custom-control-label', {
              onclick: () => { this.ignorePresent_ = !this.ignorePresent_ },
              disabled: this.loading_
            }, 'Игнорировать существующие')
          ]),

          m('button.btn.btn-outline-dark', { type: 'submit', disabled: !this.file_ || this.loading_ }, m('i.fa.fa-upload'))
        ]) // form
      ]), // nav

      // Default parameters values
      m('ul.list-group.list-group-flush.mb-2', [
        m('li.list-group-item', m('h5', 'Параметры по-умолчанию')),
        m('li.list-group-item', m('.input-group', [
          m('.input-group-prepend', m('span.input-group-text', 'Уровень привилегий')),
          m('input.form-control', {
            type: 'text',
            value: this.defaultPrivilege_,
            oninput: event => {
              this.defaultPrivilege_ = parseInt(event.target.value, 10)
            }
          })
        ])),
        m('li.list-group-item', m('.input-group', [
          m('.input-group-prepend', m('span.input-group-text', 'Описание')),
          m('input.form-control', {
            type: 'text',
            value: this.defaultComment_,
            oninput: m.withAttr('value', value => this.defaultComment_ = value)
          })
        ]))
      ]),

      // Parameters accordance
      m('ul.list-group.list-group-flush.mb-2', [
        m('li.list-group-item', m('h5', 'Соответствие параметров')),
        params.map(param => {
          return m('li.list-group-item', m('.input-group', [
            m('.input-group-prepend', m('span.input-group-text', param)),
            m('select.custom-select')
          ]))
        })
      ]),

      // Progress bar
      this.progress_ ?
        m('.progress', [
          m('.progress-bar.progress-bar-striped', {
            role: 'progressbar',
            style: `width: ${this.progress_}%`,
            class: this.progress_ >= 100 ? 'bg-success' : 'progress-bar-animated'
          }, `${this.progress_}%`)
        ]) : null,

    ]) // card_import
  }
}
