'use strict'
import m from 'mithril'
import AccessPointModel from '../../models/access-point'
import SelectByName from '../select-by-name'
import ScheduleModel from '../../models/schedule'

export default class AccessProfilePointsEdit {
  constructor(vnode) {
    this.addedPointsSchedules_ = vnode.attrs.added_points_schedules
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
          const found = this.addedPointsSchedules_.find(ap => ap.uuid === point.uuid)
          if (found) {
            point.schedule_uuid = found.schedule_uuid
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
      m('.input-group.mb-2', [
        m('.input-group-prepend', [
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
      m('.list-group', [
        this.addedPoints_.map(point => {
          return m('.list-group-item', { key: point.uuid }, [
            m('h6.mb-3', `${point.name}: ${point.terraA} -> ${point.terraB}`),
            m('.input-group.mb-2', [
              m(SelectByName, {
                Model: ScheduleModel,
                on_select_cb: schedule => {
                  if (schedule) {
                    point.schedule_uuid = schedule.uuid
                  } else {
                    point.schedule_uuid = ''
                  }
                  this.onAddedPointsChangeCallback_(this.addedPoints_)
                },
                on_error_cb: err => { this.error = err.message },
                selected_uuid: point.schedule_uuid ? point.schedule_uuid : '',
                label: 'по раписанию'
              }),
            ]),
            m('button.btn.btn-outline-danger.btn-sm', { onclick: () => { this.removeAccessPoint(point) } }, 'Удалить')
          ])
        })
      ])
    ])
  }
}
