'use strict'
import m from 'mithril'
import DirectoryModel from '../models/directory'

export default class DirectoryEdit {
  constructor(vnode) {
    this.dir_ = vnode.attrs.dir || new DirectoryModel()
    this.onSave_ = vnode.attrs.on_save_cb || (() => {})
    this.onCancel_ = vnode.attrs.on_cancel_cb || (() => {})
    this.editForm_ = vnode.attrs.edit_form || false
  }

  createButtons() {
    if (this.editForm_) {
      return [
        m('button.btn.btn-outline-success.mr-2', { type: 'button', onclick: () => { { this.onSave_() } } }, 'Сохранить'),
        m('button.btn.btn-outline-dark', { type: 'button', onclick: () => { this.onCancel_() } }, 'Отмена')
      ]
    } else {
      return m('button.btn.btn-outline-dark', { type: 'button', onclick: () => { if (this.onSave_) { this.onSave_() } } }, 'Создать')
    }
  }

  view() {
    return m('.card.mb-4', { class: this.editForm_ ? 'shadow-lg' : '' }, [
      m('.card-header.h5', this.editForm_ ? this.dir_.name : 'Создать новый справочник'),
      m('.card-body', [
        m('.form-group', [
          m('label', { for: 'dir_name' }, 'Название'),
          m('input.form-control#dir_name', {
            placeholder: 'Введите название',
            value: this.dir_.name,
            oninput: m.withAttr('value', value => { this.dir_.name = value })
          })
        ]),
        m('.form-group', [
          m('label', { for: 'dir_value_type' }, 'Тип значений'),
          m('select.form-control#dir_value_type',
          {
            value: this.dir_.value_type,
            oninput: m.withAttr('value', value => this.dir_.value_type = value)
          }, [
            m('option', { value: 'string', selected: this.dir_.value_type === 'string' }, 'Строка'),
            m('option', { value: 'integer', selected: this.dir_.value_type === 'integer' }, 'Целое число')
          ])
        ]),
        m('.form-group', [
          m('label', { for: 'dir_values' }, 'Значения'),
          m('textarea.form-control#dir_values', {
            rows: 10,
            placeholder: 'Введите значения: каждое значение с новой строки',
            value: this.dir_.values.join('\n'),
            oninput: m.withAttr('value', value => {
              this.dir_.values = value.split('\n')
            })
          })
        ]),
        this.createButtons()
      ])
    ])
  }
}
