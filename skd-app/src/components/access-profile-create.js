'use strict'
import m from 'mithril'
import AccessProfileModel from '../models/access-profile'
import AccessPointModel from '../models/access-point'

export default class AccessProfileCreate {
  constructor() {
    this.profile_ = new AccessProfileModel()
    this.points_ = []
    this.addedPoints_ = []
    this.status_ = m('')
    this.selectedPointUuid_ = null
  }

  oncreate() {
    AccessPointModel.loadAll()
      .then(points => {
        this.points_ = points
        if (this.points_.length) {
          this.selectedPointUuid_ = this.points_[0].uuid
        }
      })
      .catch(err => {
        this.error = `Ошибка при загрузке точек прохода: ${err.message}`
      })
  }

  set success(message) { this.status_ = m('div', { class: 'alert alert-success', role: 'alert' }, message) }

  set error(message) { this.status_ = m('div', { class: 'alert alert-danger', role: 'alert' }, message) }

  createProfile() {
    this.status_ = m('')
    this.profile_.create()
      .then(() => {
        this.success = `Профиль ${this.profile_.name} успешно создан`
        this.profile_ = new AccessProfileModel()
      })
      .catch(err => {
        this.error = `Не удалось создать профиль: ${err.message}`
      })
  }

  addAccessPoint() {
    if (this.selectedPointUuid_) {
      this.profile_.addAccessPoint(this.selectedPointUuid_)
      this.points_ = this.points_.filter(point => {
        if (point.uuid !== this.selectedPointUuid_) {
          return true
        } else {
          this.addedPoints_.push(point)
          return false
        }
      })
      if (this.points_.length) {
        this.selectedPointUuid_ = this.points_[0].uuid
      }
    }
  }

  removeAccessPoint(point) {
    this.addedPoints_ = this.addedPoints_.filter(item => {
      if (item.uuid !== point.uuid) {
        return true
      } else {
        this.points_.push(point)
        return false
      }
    })
    this.selectedPointUuid_ = this.points_[0].uuid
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
        m('label', { for: 'profile_points' }, 'Точки доступа'),
        m('div', { class: 'input-group' }, [
          m('div', { class: 'input-group-prepend' }, [
            m('button', { type: 'button', class: 'btn btn-outline-success', onclick: () => { this.addAccessPoint() } }, 'Добавить')
          ]),
          m('select', {
            id: 'profile_points',
            class: 'form-control',
            oninput: m.withAttr('value', value => { this.selectedPointUuid_ = value })
          }, [
            this.points_.map(point => {
              return m('option', {
                key: point.uuid,
                selcted: this.selectedPointUuid_ ? point.uuid === this.selectedPointUuid_ : false,
                value: point.uuid
              }, point.name)
            })
          ])
        ])
      ]),

      this.addedPoints_.length ?
        m('div', { class: 'form-group' }, m('ul', { class: 'list-group' }, [
          this.addedPoints_.map(point => {
            return m('li', { key: point.uuid, class: 'list-group-item' }, [
              m('span', { class: 'text align-middle', oncreate: m.route.link }, point.name),
              m('button', { class: 'btn btn-outline-danger btn-sm float-right', onclick: () => { this.removeAccessPoint(point) } }, 'X')
            ])
          })
        ]))
        : m(''),

      m('button', { type: 'submit', class: 'btn btn-outline-dark', onclick: () => this.createProfile() }, 'Создать')
    ])
  }
}
