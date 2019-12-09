'use strict'
import m from 'mithril'
import AccessProfileModel from '../../models/access-profile'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import ScheduleModel from '../../models/schedule'
import Status from '../status'
import AccessProfileEdit from './access-profile-edit'

export default class AccessProfileList {
  constructor() {
    this.profiles_ = []
    this.points_ = []
    this.schedules_ = []
    this.status_ = new Status()
    this.newProfile_ = new AccessProfileModel()
  }

  createNewProfileCard() {
    m.mount(document.getElementById('new_access_profile'), null)
    m.mount(document.getElementById('new_access_profile'), {
      view: () => {
        return m(AccessProfileEdit, {
          profile: this.newProfile_,
          access_points: this.points_,
          on_created_cb: () => {
            this.createProfileTagList(this.newProfile_)
            this.profiles_.push(this.newProfile_)
            this.newProfile_ = new AccessProfileModel()
            this.createNewProfileCard()
            m.redraw()
          }
        })
      }
    })
  }

  createProfileTagList(profile) {
    profile.mTagPoints = new Map()
    const allProfilePoints = []
    profile.access_points.forEach(ap => {
      const point = this.points_.find(point => point.uuid === ap.uuid)
      if (!point) { return }

      const pointData = { point: point, schedule_uuid: ap.schedule_uuid }
      allProfilePoints.push(pointData)
      point.tags.forEach(tag => {
        const split = tag.split(':', 3)
        split[1] = split[1] ? ' ' + split[1] + ' этаж' : ''
        split[2] = split[2] ? ', здание ' + split[2] : ''
        tag = split[0] + split[1] + split[2]
        let tagPoints = profile.mTagPoints.get(tag)
        if (tagPoints === undefined) {
          tagPoints = []
          profile.mTagPoints.set(tag, tagPoints)
        }
        if (tagPoints.find(tagPoint => tagPoint.point.uuid === point.uuid) === undefined) {
          tagPoints.push(pointData)
        }
      })
    })

    profile.mTagPoints.set('Все точки прохода профиля', allProfilePoints)
  }

  oncreate() {
    m.mount(document.getElementById('profile_list_status_container'), this.status_)

    AccessPointsFactory.loadAll()
      .then(points => {
        this.points_ = points
        return ScheduleModel.loadAll()
      })
      .then(schedules => {
        this.schedules_ = schedules
        return AccessProfileModel.loadAll()
      })
      .then(profiles => {
        this.profiles_ = profiles
        if (profiles.length) {
          // Create access ponts territories tags to profiles map
          this.profiles_.forEach(profile => this.createProfileTagList(profile))
        } else {
          this.status_.success = 'Нет профилей'
        }

        this.createNewProfileCard()
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login') }
        this.status_.error = `Ошибка при загрузке данных: ${err.message}`
        this.createNewProfileCard()
      })
  }

  view() {
    return m('#access_profiles_list', [
      m('#profile_list_status_container'),
      m('.row', [
        this.profiles_.map(profile => {
          return m('.col-lg-6', [
            m(AccessProfileEdit, {
              profile: profile,
              access_points: this.points_,
              schedules: this.schedules_,
              on_saved_cb: () => { this.createProfileTagList(profile) },
              on_deleted_cb: () => { this.profiles_ = this.profiles_.filter(item => item.uuid === profile.uuid); m.redraw() }
            })
          ]) // col
        }),
        m('.col-lg-6', m('#new_access_profile')),
      ]), // row
      m('#confirm_delete_dialog')
    ])
  }
}
