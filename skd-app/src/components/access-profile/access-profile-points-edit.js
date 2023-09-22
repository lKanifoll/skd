import m from 'mithril'
import SelectByName from '../select-by-name'
import ScheduleModel from '../../models/schedule'

// Access points floors are arrays with floors data arrays example: [uuid, floorNumber:controlFlag]
const extractData = floors => Object.entries(floors)
  .map(([uuid, { floor, control }]) => [uuid, `${floor}:${control ? '1' : '0'}`])

const getFormattedLabel = floorData => `Этаж ${floorData.split(':')[0]}`

export default class AccessProfilePointsEdit {
  constructor(vnode) {
    this.points_ = []
    this.addedPoints_ = []
    this.notAddedPoints_ = []
    this.selectedPointUuid_ = null
    this.selectedPointFloorUuid_ = {}
    this.notAddedFloors_ = {}
    this.addedFloors_ = []
    this.controlledPointsFloors_ = {}
    this.notControlledPointsFloors_ = {}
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
      const pointFloors = { ...point.point.floors }
      const pointFloorsData = extractData(pointFloors)

      const controlledFloors = []
      const notControlledFloors = []
      pointFloorsData.forEach(dataItem => {
        const [, floorData] = dataItem
        if (+floorData.split(':')[1]) {
          controlledFloors.push(dataItem)
        } else {
          notControlledFloors.push(dataItem)
        }
      })

      this.notControlledPointsFloors_[point.uuid] = notControlledFloors
      this.controlledPointsFloors_[point.uuid] = controlledFloors

      const found = this.addedPointsSchedules_.find(ap => ap.uuid === point.uuid)
      if (found) {
        const foundedFloors = Object.entries(found.floors)
        this.mPointsSchedules_[point.uuid] = {
          uuid: found.schedule_uuid,
          floors: foundedFloors
        }

        foundedFloors.forEach(([foundedUuid]) => {
          delete pointFloors[foundedUuid]
        })

        this.notAddedFloors_[point.uuid] = extractData(pointFloors)

        this.addedPoints_.push(point)
      } else {
        this.notAddedPoints_.push(point)
      }
    })

    Object.entries(this.notAddedFloors_).forEach(([pointUuid, points]) => {
      if (this.notAddedFloors_[pointUuid].length) {
        this.selectedPointFloorUuid_[pointUuid] = points[0][0]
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
      this.notAddedPoints_ = this.notAddedPoints_.filter(item => item.uuid !== this.selectedPointUuid_)

      this.notAddedFloors_[point.uuid] = this.controlledPointsFloors_[point.uuid]

      this.mPointsSchedules_[point.uuid] = {
        uuid: point.schedule_uuid ? point.schedule_uuid : '',
        floors: this.notControlledPointsFloors_[point.uuid]
      }

      this.addedPoints_.push(point)
      if (this.notAddedPoints_.length) {
        this.selectedPointUuid_ = this.notAddedPoints_[0].uuid
      } else {
        this.selectedPointUuid_ = null
      }

      if (this.notAddedFloors_[point.uuid].length) {
        this.selectedPointFloorUuid_[point.uuid] = this.notAddedFloors_[point.uuid][0][0]
      } else {
        this.selectedPointFloorUuid_[point.uuid] = null
      }

      this.onAddedPointsChangeCallback_(this.mPointsSchedules_)
    }
  }

  addFloor(point) {
    if (this.selectedPointFloorUuid_[point.uuid]) {
      const pointFloors = this.notAddedFloors_[point.uuid]
      const floor = pointFloors
        .find(([uuid]) => uuid === this.selectedPointFloorUuid_[point.uuid])
      this.notAddedFloors_[point.uuid] = pointFloors
        .filter(([uuid]) => uuid !== this.selectedPointFloorUuid_[point.uuid])

      if (this.notAddedFloors_[point.uuid].length) {
        this.selectedPointFloorUuid_[point.uuid] = this.notAddedFloors_[point.uuid][0][0]
      } else {
        this.selectedPointFloorUuid_[point.uuid] = null
      }

      if (floor) {
        this.mPointsSchedules_[point.uuid].floors.push(floor)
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

  removeFloor(point, floor) {
    this.mPointsSchedules_[point.uuid].floors = this.mPointsSchedules_[point.uuid].floors.filter(([uuid]) => uuid !== floor[0])
    this.notAddedFloors_[point.uuid].push(floor)
    this.selectedPointFloorUuid_[point.uuid] = this.notAddedFloors_[point.uuid][0][0]

    this.onAddedPointsChangeCallback_(this.mPointsSchedules_)
  }

  view() {
    return m('access_profile_points_edit', [
      this.addedPoints_.length ? m('.list-group.scroling-list.overflow-auto', [
        this.addedPoints_.map(point => m('.list-group-item', { key: point.uuid }, [
          m('.list-group-item', [
            m('.input-group', [
              m('button.btn.btn-outline-danger.mr-3', {
                type: 'button',
                onclick: () => { this.removeAccessPoint(point) }
              }, m('i.fas.fa-trash-alt')),
              m(SelectByName, {
                Model: ScheduleModel,
                models: this.schedules_,
                empty_option: 'Доступ круглосуточно',
                on_select_cb: schedule => {
                  if (schedule) {
                    this.mPointsSchedules_[point.uuid].uuid = schedule.uuid
                  } else {
                    this.mPointsSchedules_[point.uuid].uuid = ''
                  }
                  this.onAddedPointsChangeCallback_(this.mPointsSchedules_)
                },
                on_error_cb: err => { this.error = err.message },
                selected_uuid: this.mPointsSchedules_[point.uuid].uuid ? this.mPointsSchedules_[point.uuid].uuid : '',
                invalid_feedback: 'Установлено несуществующее расписание',
                label: `${point.name}`
              })],
            point.type === 'lift' && this.notAddedFloors_[point.uuid].length ? m('.input-group.mt-2',
              m('button.btn.btn-outline-success', { type: 'button', onclick: () => this.addFloor(point) }, m('i.fa.fa-plus')),
              m('select.custom-select', {
                id: 'profile_floors',
                oninput: m.withAttr('value', value => { this.selectedPointFloorUuid_[point.uuid] = value })
              }, [
                this.notAddedFloors_[point.uuid].map(([uuid, floorData]) => m('option', {
                  key: uuid,
                  selected: this.selectedPointFloorUuid_[point.uuid] ? uuid === this.selectedPointFloorUuid_[point.uuid] : false,
                  value: uuid
                }, getFormattedLabel(floorData)))
              ])) : null),
            this.mPointsSchedules_[point.uuid].floors.sort((a, b) => b[1].split(':')[0] - a[1].split(':')[0]).map((floor) => m('.input-group.mt-2', m('button.btn.btn-outline-danger.mr-3', {
              type: 'button',
              disabled: !+floor[1].split(':')[1],
              onclick: () => {
                this.removeFloor(point, floor)
              }
            }, m('i.fas.fa-trash-alt')), m('.col-form-label', !+floor[1].split(':')[1] ? { style: 'color: gray' } : {}, getFormattedLabel(floor[1])))),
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
