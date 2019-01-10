'use strict'
import m from 'mithril'
import AccessProfileModel from '../models/access-profile'
import AccessProfilePointsEdit from './access-profile-points-edit'

export default class AccessProfileEdit {
  constructor() {
    this.profile_ = new AccessProfileModel()
    this.status_ = m('')
  }

  set success(message) {
    this.status_ = m('div', { class: 'alert alert-success', role: 'alert' }, message)
  }

  set error(message) {
    this.status_ = m('div', { class: 'alert alert-danger', role: 'alert' }, message)
  }

  oncreate() {
    AccessProfileModel.loadById(m.route.param('uuid'))
      .then(profile => {
        this.profile_ = profile
        m.mount(document.getElementById('access_profile_points_edit'), {
          view: () => {
            return m(AccessProfilePointsEdit, {
              added_points_ids: this.profile_.access_points,
              on_error_callback: err => { this.error = err },
              on_added_points_change_callback: addedPoints => { this.onAddedPointsChange(addedPoints) }
            })
          }
        })
      })
      .catch(err => {
        this.error = `Не удалось загрузить данные профиля: ${err.message}`
      })
  }

  saveProfile() {
    this.status_ = m('')
    this.profile_.save()
      .then(() => {
        this.success = `Данные успешно сохранены`
      })
      .catch(err => {
        this.error = `Ошибка при сохранении данных: ${err.message}`
      })
  }

  onAddedPointsChange(addedPoints) {
    this.profile_.access_points = addedPoints.map(point => {
      return point.uuid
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
          oninput: m.withAttr('value', value => { this.profile_.name = value })
        })
      ]),

      m('br'),
      m('div', { id: 'access_profile_points_edit' }),
      m('br'),

      m('div', { class: 'input-group' }, m('button', {
        type: 'button', class: 'btn btn-outline-dark', onclick: () => { this.saveProfile() }
      }, 'Сохранить')),
      m('br')
    ])
  }
}
