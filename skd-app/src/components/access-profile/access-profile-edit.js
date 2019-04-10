'use strict'
import m from 'mithril'
import AccessProfileModel from '../../models/access-profile'
import AccessProfilePointsEdit from './access-profile-points-edit'

export default class AccessProfileEdit {
  constructor() {
    this.profile_ = new AccessProfileModel()
  }

  clearStatus() {
    m.render(document.getElementById('status_container'), null)
  }

  set success(message) {
    m.render(document.getElementById('status_container'), m('.alert.alert-success', { role: 'alert'}, message))
  }

  set error(message) {
    m.render(document.getElementById('status_container'), m('.alert.alert-danger', { role: 'alert'}, message))
  }

  oncreate() {
    AccessProfileModel.loadById(m.route.param('uuid'))
      .then(profile => {
        this.profile_ = profile
        m.mount(document.getElementById('access_profile_points_edit'), {
          view: () => {
            return m(AccessProfilePointsEdit, {
              added_points_schedules: this.profile_.access_points,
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
    this.clearStatus()
    this.profile_.save()
      .then(() => {
        this.success = `Данные успешно сохранены`
      })
      .catch(err => {
        this.error = `Ошибка при сохранении данных: ${err.message}`
      })
  }

  onAddedPointsChange(addedPoints) {
    this.profile_.clearAccessPoints()
    addedPoints.forEach(point => {
      let scheduleUuid = point.schedule_uuid
      if (!scheduleUuid) { scheduleUuid = '' }
      this.profile_.addAccessPoint(point.uuid, scheduleUuid)
    })
  }

  view() {
    return m('access_profile_edit', [
      m('#status_container'),
      // m('div', { class: 'input-group' }, [
      //   m('div', { class: 'input-group-prepend' }, m('span', { class: 'input-group-text' }, 'ID')),
      //   m('input', {
      //     type: 'text',
      //     class: 'form-control',
      //     disabled: 'true',
      //     value: this.profile_.uuid
      //   })
      // ]),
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
