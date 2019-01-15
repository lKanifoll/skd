'use strict'
import m from 'mithril'
import AccessProfileModel from '../models/access-profile'
import AccessProfilePointsEdit from '../components/access-profile-points-edit'

export default class AccessProfileCreate {
  constructor() {
    this.profile_ = new AccessProfileModel()
    this.status_ = m('')
  }

  oncreate() {
    m.mount(document.getElementById('access_profile_points_edit'), {
      view: () => {
        return m(AccessProfilePointsEdit, {
          added_points_ids: [],
          on_error_callback: err => { this.error = err },
          on_added_points_change_callback: (addedPoints => { this.onAddedPointsChange(addedPoints) })
        })
      }
    })
  }

  set success(message) { this.status_ = m('div', { class: 'alert alert-success', role: 'alert' }, message) }

  set error(message) { this.status_ = m('div', { class: 'alert alert-danger', role: 'alert' }, message) }

  createProfile() {
    this.status_ = m('')
    this.profile_.create()
      .then(() => {
        this.success = m(`a[href=/access_profiles/${this.profile_.uuid}]`, { oncreate: m.route.link }, `Профиль "${this.profile_.name}" успешно создан`)
        this.profile_ = new AccessProfileModel()
      })
      .catch(err => {
        this.error = `Не удалось создать профиль: ${err.message}`
      })
  }

  onAddedPointsChange(addedPoints) {
    this.profile_.access_points = addedPoints.map(point => {
      return point.uuid
    })
  }

  view() {
    return m('access_profile_create', [
      m('p', { class: 'h3 text-center' }, 'Создать новый профиль'),
      this.status_,
      // UUID
      m('div', { class: 'form-group' }, [
        m('label', { for: 'profile_uuid' }, 'ID'),
        m('input', { type: 'text', class: 'form-control', id: 'profile_uuid', disabled: true, value: this.profile_.uuid })
      ]),
      // name
      m('div', { class: 'form-group' }, [
        m('label', { for: 'profile_name' }, 'Имя профиля'),
        m('input', {
          type: 'text',
          class: 'form-control',
          id: 'profile_name',
          placeholder: 'Введите имя профиля',
          oninput: m.withAttr('value', value => { this.profile_.name = value })
        })
      ]),
      // Access points
      m('div', { class: 'form-group' }, [
        m('label', { for: 'access_profile_points_edit' }, 'Точки прохода'),
        m('div', { id: "access_profile_points_edit" })
      ]),

      m('button', { type: 'submit', class: 'btn btn-outline-dark', onclick: () => this.createProfile() }, 'Создать')
    ])
  }
}
