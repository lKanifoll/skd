'use strict'
import m from 'mithril'
import AccessProfile from '../models/access-profile'

export default class AccessProfileEdit {
  constructor() {
    this.profile_ = new AccessProfile()
    this.status_ = m('')
  }

  set success(message) {
    this.status_ = m('div', { class: 'alert alert-success', role: 'alert' }, message)
  }

  set error(message) {
    this.status_ = m('div', { class: 'alert alert-danger', role: 'alert' }, message)
  }

  oncreate() {
    AccessProfile.loadById(m.route.param('uuid'))
    .then(profile => {
      this.profile_ = profile
    })
    .catch(err => {
      this.error = `Не удалось загрузить профиль: ${err.message}`
    })
  }

  saveProfile() {
    this.profile_.save()
      .then(() => {
        this.success = `Данные успешно сохранены`
      })
      .catch(err => {
        this.error = `Ошибка при сохранении данных: ${err.message}`
      })
  }

  view() {
    return m('access_profile_edit', [
      this.status_,
      m('div', { class: 'input-group' }, [
        m('div', { class: 'input-group-prepend' }, m('span', { class: 'input-group-text' }, 'ID')),
        m('input', {
          type: 'text',
          class: 'form-control',
          disabled: 'true',
          value: this.profile_.uuid
        })
      ]),
      m('div', { class: 'input-group' }, [
        m('div', { class: 'input-group-prepend' }, m('span', { class: 'input-group-text' }, 'Имя')),
        m('input', {
          type: 'text',
          class: 'form-control',
          placeholder: 'Имя',
          value: this.profile_.name,
          oninput: value => { this.profile_.name = value }
        })
      ]),
      // m('div', { class:  }),

      m('br'),
      m('div', { class: 'input-group' }, m('button', {
        type: 'button', class: 'btn btn-outline-dark', onclick: () => { this.saveProfile() }
      }, 'Сохранить')),
      m('br')
    ])
  }
}
