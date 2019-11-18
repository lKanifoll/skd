'use strict'
import m from 'mithril'
import CardModel from '../../models/card'
import StaffModel from '../../models/staff'
import ConfirmDialog from '../confirm-dialog'
import Status from '../status'
import ExpireTimePicker from '../date-time/expire-time-picker'

export default class CardEdit {
  constructor() {
    this.card_ = new CardModel()
    this.deleteDialog_ = null
    this.status_ = new Status()
  }

  oninit() {
    const code = m.route.param('code')
    CardModel.load(code)
      .then(card => {
        this.card_ = card
        if (card.user_uuid) { return StaffModel.load(card.user_uuid) }
        else return null
      })
      .then(employee => {
        if (employee) { this.card_.user_name = m(`a[href=/employee/${employee.uuid}]`, { oncreate: m.route.link }, employee.full_name) }
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/card/' + this.card_.code }) }
        this.status_.error = `Ошибка при загрузке данных: ${err.message}`
      })
  }

  oncreate() {
    m.mount(document.getElementById('card_edit_status'), this.status_)
    document.getElementById('card_privilege').focus()
  }

  onSaveCard() {
    if (this.card_.privilege === null) { return }

    this.status_.clear()
    m.render(document.getElementById('save_btn'), m('.spinner-grow.spinner-grow-sm'))

    this.card_.save()
      .then(() => {
        m.render(document.getElementById('save_btn'), 'Сохранить')
      })
      .catch(err => {
        this.status_.error = `Ошибка при сохранении данных: ${err.message}`
        m.render(document.getElementById('save_btn'), 'Сохранить')
      })
  }

  onDeleteCard() {
    this.status_.clear()
    m.render(document.getElementById('delete_btn'), '.spinner-grow.spinner-grow-sm')

    this.card_.delete()
      .then(() => {
        m.route.set('/cards')
      })
      .catch(err => {
        m.render(document.getElementById('delete_btn'), 'Удалить')
        this.status_.error = `Ошибка удаления карты: ${err.message}`
      })
  }

  view() {
    return m('card_edit', [
      m('#card_edit_status'),
      m('form.card.shadow', { style: 'max-width: 640px', onsubmit: event => { event.preventDefault(); this.onSaveCard(); return false } }, [
        m('.card-header.d-flex.align-items-center', [
          m('h5.flex-grow-1', this.card_.code),
          m('button.btn.btn-outline-dark.mr-1', m('i.far.fa-save')),
          m('button.btn.btn-outline-danger', m('i.fas.fa-trash-alt'))
        ]),
        m('.card-body', [
          // Card privilege
          m('.input-group.mb-1', [
            m('.input-group-prepend', m('span.input-group-text', 'Уровень привилегий')),
            m('input.form-control#card_privilege', {
              type: 'text',
              value: this.card_.privilege,
              oninput: event => {
                this.card_.privilege = event.target.value
                if (this.card_.privilege !== null) {
                  event.target.classList.remove('is-invalid')
                } else {
                  event.target.classList.add('is-invalid')
                }
              }
            }),
            m('.invalid-feedback', `Введите число`),
          ]),

          // Disposable
          m('.input-group.mb-1', [
            m('.input-group-prepend', m('span.input-group-text', 'Тип карты')),
            m('select.custom-select#card_disposable', {
              value: this.card_.disposable_,
              oninput: m.withAttr('value', value => this.card_.disposable = value === 'true')
            }, [
              m('option', { value: 'false', selected: this.card_.disposable }, 'Многократная'),
              m('option', { value: 'true', selected: this.card_.disposable }, 'Однократная')
            ])
          ]),

          m('.input-group.mb-1', [
            m('.input-group-prepend', m('span.input-group-text', 'Время действия')),
            m(ExpireTimePicker, {
              expire: this.card_.expire,
              on_input_cb: expire => this.card_.expire = expire
            })
          ]),

          // Comment
          m('.input-group', { class: this.card_.user_uuid ? 'mb-1' : 'mb-3' }, [
            m('.input-group-prepend', m('span.input-group-text', 'Описание')),
            m('input.form-control#card_comment', {
              type: 'text',
              value: this.card_.comment,
              oninput: m.withAttr('value', value => {
                this.card_.comment = value
              })
            })
          ]),

          this.card_.user_uuid ?
            m('.input-group.mb-3', [
              m('.input-group-prepend', m('span.input-group-text#user', 'Пользователь')),
              m(`a[href=/employee/${this.card_.user_uuid}]`, {
                class: 'form-control',
                'aria-label': 'Пользователь',
                'aria-describedby': 'Пользователь',
                oncreate: m.route.link
              }, this.card_.user_name)
            ]) : null,

          m('button.btn.btn-outline-dark#save_btn', { type: 'submit' }, 'Сохранить'),
          m('button.btn.btn-outline-danger#delete_btn.float-right', {
            type: 'button',
            onclick: () => {
              this.deleteDialog_ = m(ConfirmDialog, {
                id: 'delBtn',
                question: `Вы действительно хотите удалить карту #${this.card_.code}?`,
                on_confirm_cb: () => this.onDeleteCard()
              })
            }
          }, 'Удалить' ),
          this.deleteDialog_
        ]) // card-body
      ]) // card
    ])
  }
}
