'use strict'
import m from 'mithril'
import AccessPointModel from '../models/access-point'

export default class AccessProfilePointsEdit {
  constructor(vnode) {
    this.addedPointsIds_ = vnode.attrs.added_points_ids
    this.onErrorCallback_ = vnode.attrs.on_error_callback
    this.onAddedPointsChangeCallback_ = vnode.attrs.on_added_points_change_callback
    this.addedPoints_ = []
    this.points_ = []
    this.selectedPointUuid_ = null
  }

  oncreate() {
    AccessPointModel.loadAll()
      .then(points => {
        this.points_ = points
        this.points_ = this.points_.filter(point => {
          if (this.addedPointsIds_.find(uuid => { return uuid === point.uuid })) {
            this.addedPoints_.push(point)
            return false
          } else {
            return true
          }
        })
        if (this.points_.length) {
          this.selectedPointUuid_ = this.points_[0].uuid
        }
      })
      .catch(err => {
        this.onErrorCallback_(`Ошибка при загрузке точек прохода: ${err.message}`)
      })
  }

  addAccessPoint() {
    if (this.selectedPointUuid_) {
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

      this.onAddedPointsChangeCallback_(this.addedPoints_)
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

    this.onAddedPointsChangeCallback_(this.addedPoints_)
  }

  view() {
    return m('access_profile_points_edit', [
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
      ]),
      m('ul', { class: 'list-group' }, [
        this.addedPoints_.map(point => {
          return m('li', { key: point.uuid, class: 'list-group-item' }, [
            m('span', { class: 'text align-middle' }, point.name),
            m('button', { class: 'btn btn-outline-danger btn-sm float-right', onclick: () => { this.removeAccessPoint(point) } }, 'X')
          ])
        })
      ])
    ])
  }
}
