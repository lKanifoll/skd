'use strict'
import m from 'mithril'
import AccessProfileModel from '../../models/access-profile'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import ScheduleModel from '../../models/schedule'
import Status from '../status'
import AccessProfileEdit from './access-profile-edit'
import AccessProfileNavlist from './access-profile-navlist'

export default class AccessProfileList {
  constructor() {
    this.profiles_ = []
    this.points_ = []
    this.schedules_ = []
    this.status_ = new Status()
    this.newProfile_ = new AccessProfileModel()
  }

  profileList() {
    return m('.card.shadow', {
      key: this.profile_.uuid,
    },
      [
      m('.card-header', [
        m()
        ]),
      m('.card-body', [
        m('.list-group.list-group-flush',[
          
          ])
        ])
      ]
    );
  }
  profileListItem() {

  }
  profileWin() {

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
        if (!profiles.length) {
          this.status_.success = 'Нет профилей'
        }

        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login') }
        this.status_.error = `Ошибка при загрузке данных: ${err.message}`
      })
  }

  view() {
    // console.log(this);
    return m('#access_profiles_list', [
      m('#profile_list_status_container'),
      m('.row', [
        m('.col-lg-6', [
          m('.card.shadow', [
            m('.card-header', [
              ]),
            m('.card-body', [
              m('.list-group.list-group-flush', [
                this.profiles_.map(profile => {
                  return m('.list-group-item.list-group-item-action.text-black-50', [
            m(AccessProfileNavlist, {
              profile: profile,
              access_points: this.points_,
              schedules: this.schedules_,
              on_saved_cb: () => {},
              on_deleted_cb: () => { this.profiles_ = this.profiles_.filter(item => item.uuid !== profile.uuid); m.redraw() }
            })
          ]) // col
                })
                ])
              ])
            ])
          ]),
        m('.col-lg-6', [
          this.profiles_.map(profile => {
            return m('.col-lg-12', [
              m(AccessProfileEdit, {
                profile: profile,
                access_points: this.points_,
                schedules: this.schedules_,
                on_saved_cb: () => { this.createProfileTagList(profile) },
                on_deleted_cb: () => { this.profiles_ = this.profiles_.filter(item => item.uuid === profile.uuid); m.redraw() }
              })
            ]) // col
          })
        ]),
        m('.col-lg-12', m(AccessProfileEdit, {
          profile: this.newProfile_,
          access_points: this.points_,
          schedules: this.schedules_,
          on_created_cb: () => {
            this.profiles_.push(this.newProfile_)
            this.newProfile_ = new AccessProfileModel()
            m.redraw()
          }
        })),
      ]), // row
      m('#confirm_delete_dialog')
    ])
  }
}
