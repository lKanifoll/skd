'use strict'
import m from 'mithril'
import DirectoryModel from '../models/directory'

export default class AdminDirectories {
  constructor() {
    this.dirs_ = []
    this.newDir_ = new DirectoryModel()
  }

  clearStatus() {
    m.render(document.getElementById('admin_directories_status'), null)
  }

  set error(message) {
    m.render(document.getElementById('admin_directories_status'), m('.alert.alert-danger', { role: 'alert' }, message))
  }

  oncreate() {
    DirectoryModel.loadAll()
      .then(dirs => {
        this.dirs_ = dirs
      })
      .catch(err => {
        this.error = `Не удалось загрузить справочники: ${err.message}`
      })
  }

  createNewDir() {
    this.clearStatus()
    this.newDir_.create()
      .then(() => {
        this.dirs_.push(this.newDir_)
        this.newDir_ = new DirectoryModel()
      })
      .catch(err => {
        this.error = `Не удалось создать справочник: ${err.message}`
      })
  }

  deleteDir(dir) {
    this.clearStatus()
    dir.delete()
      .then(() => this.dirs_ = this.dirs_.filter(item => dir.name !== item.name))
      .catch(err => this.error = err.message)
  }

  view() {
    return m('admin_directories', [
      m('#admin_directories_status'),

      // Existing directories cards
      m('.row', [
        this.dirs_.map((dir, idx) => {
          return m('.col-sm-auto', { key: `#dir_${idx}`}, [
            m('.card.mb-4', [
              m('.card-header.h5', [
                m('span.mr-2', dir.name),
                m('button.btn.btn-sm.btn-outline-danger.float-right', { onclick: () => { this.deleteDir(dir) } }, 'Удалить')
              ]),
              m('ul.list-group.list-group-flush', [
                dir.values.map(value => m('li.list-group-item', value))
              ]),
            ])
          ])
        }),
      ]),

      // Create new directory card
      m('.card', [
        m('.card-header.h5', 'Создать новый справочник'),
        m('.card-body', [
          m('.form-group', [
            m('label', { for: 'dir_name' }, 'Название'),
            m('input.form-control#dir_name', {
              placeholder: 'Введите название',
              value: this.newDir_.name,
              oninput: m.withAttr('value', value => { this.newDir_.name = value })
            })
          ]),
          m('.form-group', [
            m('label', { for: 'dir_value_type' }, 'Тип значений'),
            m('select.form-control#dir_value_type',
            {
              value: 'string',
              oninput: m.withAttr('value', value => this.newDir_.value_type = value)
            }, [
              m('option', { value: 'string', selected: this.newDir_.value_type === 'string' }, 'Строка'),
              m('option', { value: 'integer', selected: this.newDir_.value_type === 'integer' }, 'Целое число')
            ])
          ]),
          m('.form-group', [
            m('label', { for: 'dir_values' }, 'Значения'),
            m('textarea.form-control#dir_values', {
              rows: 10,
              placeholder: 'Введите значения: каждое значение с новой строки',
              value: this.newDir_.values.join('\n'),
              oninput: m.withAttr('value', value => { this.newDir_.values = value.split('\n') })
            })
          ]),
          m('button.btn.btn-outline-dark', { type: 'button', onclick: () => { this.createNewDir() } }, 'Создать')
        ])
      ]),

      m('br')
    ])
  }
}
