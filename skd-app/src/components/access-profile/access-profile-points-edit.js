import m from 'mithril'
import SelectByName from '../select-by-name'
import ScheduleModel from '../../models/schedule'
import Localized from '../../models/localiztion'

export default class AccessProfilePointsEdit {
  constructor(vnode) {
    this.localized_ = new Localized()
    this.points_ = []
    this.addedPoints_ = []
    this.notAddedPoints_ = []
    this.selectedPointUuid_ = null
    this.mPointsSchedules_ = {}
    this.init(vnode)
  }

  init(vnode) {
    this.schedules_ = vnode.attrs.schedules
    this.points_ = vnode.attrs.access_points || []
    this.addedPointsSchedules_ = vnode.attrs.added_points_schedules
    this.onErrorCallback_ = vnode.attrs.on_error_callback
    this.onAddedPointsChangeCallback_ = vnode.attrs.on_added_points_change_callback

    this.addedPoints_ = []
    this.notAddedPoints_ = []
    this.points_.forEach(point => {
      const found = this.addedPointsSchedules_.find(ap => ap.uuid === point.uuid)
      if (found) {
        this.mPointsSchedules_[point.uuid] = found.schedule_uuid
        this.addedPoints_.push(point)
      } else {
        this.notAddedPoints_.push(point)
      }
    })
    if (this.notAddedPoints_.length) {
      this.selectedPointUuid_ = this.notAddedPoints_[0].uuid
    }
  }

  onupdate(vnode) {
    if (this.schedules_ !== vnode.attrs.schedules) {
      this.init(vnode)
    }
  }

  addAccessPoint() {
    if (this.selectedPointUuid_) {
      const point = this.notAddedPoints_.find(item => item.uuid === this.selectedPointUuid_)
      this.mPointsSchedules_[this.selectedPointUuid_] = ''
      this.notAddedPoints_ = this.notAddedPoints_.filter(item => item.uuid !== this.selectedPointUuid_)
      this.addedPoints_.push(point)
      if (this.notAddedPoints_.length) {
        this.selectedPointUuid_ = this.notAddedPoints_[0].uuid
      } else {
        this.selectedPointUuid_ = null
      }

      this.onAddedPointsChangeCallback_(this.mPointsSchedules_)
    }
  }

  removeAccessPoint(point) {
    delete this.mPointsSchedules_[point.uuid]
    this.addedPoints_ = this.addedPoints_.filter(item => item.uuid !== point.uuid)
    this.notAddedPoints_.push(point)
    this.selectedPointUuid_ = this.notAddedPoints_[0].uuid

    this.onAddedPointsChangeCallback_(this.mPointsSchedules_)
  }

  view() {
    return m('access_profile_points_edit', [
      this.addedPoints_.length ? m('.list-group.scroling-list.overflow-auto', [
        this.addedPoints_.map(point => m('.list-group-item', { key: point.uuid }, [
          m('.input-group', [
            m('button.btn.btn-outline-danger.mr-3', {
              type: 'button',
              onclick: () => { this.removeAccessPoint(point) }
            }, m('i.fas.fa-trash-alt')),
            m(SelectByName, {
              Model: ScheduleModel,
              models: this.schedules_,
              empty_option: this.localized_.accessProfileScheduleRoundClock,
              on_select_cb: schedule => {
                if (schedule) {
                  this.mPointsSchedules_[point.uuid] = schedule.uuid
                } else {
                  this.mPointsSchedules_[point.uuid] = ''
                }
                this.onAddedPointsChangeCallback_(this.mPointsSchedules_)
              },
              on_error_cb: err => { this.error = err.message },
              selected_uuid: this.mPointsSchedules_[point.uuid] ? this.mPointsSchedules_[point.uuid] : '',
              invalid_feedback: this.localized_.accessProfileNotExistSchedule,
              label: `${point.name}`
            })
          ]),
        ])),
      ]) : null, // input-group
      // Add access point
      this.notAddedPoints_.length
        ? m('.list-group', [
          m('.list-group-item', [
            m('.input-group.my-2', [
              m('.input-group-prepend', [
                m('button.btn.btn-outline-success', { type: 'button', onclick: () => { this.addAccessPoint() } }, m('i.fa.fa-plus'))
              ]),
              m('select.custom-select', {
                id: 'profile_points',
                oninput: m.withAttr('value', value => { this.selectedPointUuid_ = value })
              }, [
                this.notAddedPoints_.map(point => m('option', {
                  key: point.uuid,
                  selected: this.selectedPointUuid_ ? point.uuid === this.selectedPointUuid_ : false,
                  value: point.uuid
                }, point.name))
              ])
            ]),
          ])
        ]) // list-group
        : null

    ])
  }
}
