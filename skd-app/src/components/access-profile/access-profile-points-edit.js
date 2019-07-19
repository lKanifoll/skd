'use strict'
import m from 'mithril'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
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
    AccessPointsFactory.loadAll()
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
        if (err.status_ === 401) { return m.route.set('/login') }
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
      m('.list-group', [
        this.addedPoints_.map(point => {
          return m('.list-group-item', { key: point.uuid }, [
            m('.input-group', [
              m('button.btn.btn-outline-danger.mr-3', {
                onclick: () => { this.removeAccessPoint(point) }
              }, m('i.fa.fa-trash')),
              m(SelectByName, {
                Model: ScheduleModel,
                empty_option: 'Доступ круглосуточно',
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
                label: `${point.name}`
              })
            ]), // input-group
          ])
        }),

        // Add access point
        this.points_.length ?
          m('.list-group-item', [
            m('.input-group.my-2', [
              m('.input-group-prepend', [
                m('button.btn.btn-outline-success', { type: 'button',onclick: () => { this.addAccessPoint() } }, m('i.fa.fa-plus'))
              ]),
              m('select.custom-select', {
                id: 'profile_points',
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
          ]) : m('')

      ]) // list-group
    ])
  }
}
