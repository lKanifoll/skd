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

    this.filter_ = ''
    this.filteredProfiles_ = []
    this.pointsList_ = []
    this.filterPoints_ = null
    // this.newProfil_ = AccessProfilFactory.createNew()

    // this.status_ = new Status()
    this.tableView_ = true
    this.selectedProfile_ = ''

    this.onMouseDown_ = event => {
      if (this.selectedProfile_ && (!event.target.closest('[access_profile_table]') || event.target.closest('.card-header')) && !event.target.classList.contains('dropdown-item')) {
        this.selectedProfile_ = ''
        m.redraw()
      }
    }
  }
  
  filterProfiles() {
    if (!this.filter_ && this.filterPoints_ === null) {
      this.filteredProfiles_ = this.profiles_
      return
    }

    this.filteredProfiles_ = this.profiles_
    if (this.filter_) {
      this.filteredProfiles_ = this.filteredProfiles_.filter(profile => profile.name.toLocaleLowerCase().includes(this.filter_.toLocaleLowerCase()))
    }
    if (this.filterPoints_ !== null) {
      this.filteredProfiles_ = this.filteredProfiles_.filter(profile => profile.access_points.some(point => point.uuid === this.filterPoints_))
    }
    // if (this.filterFloor_ !== null) {
    //   this.filteredPoints_ = this.filteredPoints_.filter(point => point.floor === this.filterFloor_)
    // }
    // if (this.filterBuilding_ !== null) {
    //   this.filteredPoints_ = this.filteredPoints_.filter(point => point.building === this.filterBuilding_)
    // }

    this.drawProfiles()
  }

  getPointsList() {
    this.pointsList_ = []
    this.points_.forEach(point => {
      if (point.name && this.name ){

      }
    })
  }

  countSchedules_(tempvar) {
    let schedulesCount = new Array();
    let j, k;
    schedulesCount['key'] = new Array();
    schedulesCount['count'] = new Array();
    for (let i = 0; i < tempvar.length; i++) {
      j = schedulesCount['key'].indexOf(tempvar[i].schedule_uuid) >= 0 ? schedulesCount['key'].indexOf(tempvar[i].schedule_uuid) : schedulesCount['key'].length;

      schedulesCount['key'][j] = tempvar[i].schedule_uuid;
      schedulesCount['count'][j] = schedulesCount['count'][j] > 0 ? schedulesCount['count'][j]+1 : 1;
    }

    j = Math.max.apply(null, schedulesCount['count']);
    k = schedulesCount['count'].indexOf(j);

    for (let i = 0; i < this.schedules_.length; i ++) {
      if (schedulesCount['key'][k] == '') {
        return {name: 'Доступ круглосуточно', count: j}
      }

      if (this.schedules_[i].data_.uuid == schedulesCount['key'][k]) {
        return {name: this.schedules_[i].data_.name, count: j}
      }
    }
    // this.schedules_.map((schedule) => {
    // });
    return {name: 'fig', count: 'vam'}
  }

  createProfilesCards() {
    return m('.row', [
        this.filteredProfiles_.map(profile => {
          return m('.col-lg-6', [
            m(AccessProfileEdit, {
              profile: profile,
              access_points: this.points_,
              schedules: this.schedules_,
              on_saved_cb: () => {},
              on_deleted_cb: () => { this.profiles_ = this.profiles_.filter(item => item.uuid !== profile.uuid); m.redraw() }
            })
          ]) // col
        }),
        m('.col-lg-6', m(AccessProfileEdit, {
          profile: this.newProfile_,
          access_points: this.points_,
          schedules: this.schedules_,
          on_created_cb: () => {
            this.profiles_.push(this.newProfile_)
            this.newProfile_ = new AccessProfileModel()
            m.redraw()
          }
        })),
      ]) // row
  }

  createProfilesTable() {
    return  m('table.table.table-bordered.shadow', {access_profile_table: true}, [
      m('thead', [
        m('tr', [
          m('th', '#'),
          m('th', 'Имя'),
          m('th', 'Точки прохода'),
          m('th', 'Расписания'),
        ])
      ]),
      m('tbody', { style: 'cursor: pointer' }, [
        this.filteredProfiles_.map((profile, idx) => {
          if (this.selectedProfile_ === profile.uuid) {
            return m('tr', { key: profile.uuid }, [
              m(`td#selected_card_${profile.uuid}`, {
                colspan: 4,
                oncreate: () => { document.getElementById(`selected_card_${profile.uuid}`).scrollIntoView({ behavior: 'smooth', block: 'start' }) }
              }, [
                m(AccessProfileEdit, {
                  template: 'table-row',
                  profile: profile,
                  access_points: this.points_,
                  schedules: this.schedules_,
                  on_saved_cb: () => {},
                  on_deleted_cb: () => { this.profiles_ = this.profiles_.filter(item => item.uuid !== profile.uuid); this.filterProfiles(); m.redraw() }
                  })
              ])
            ])
          }

          let anyName_variable = this.countSchedules_(profile.access_points);

          return m('tr', {
              onclick: event => {
                this.selectedProfile_ = profile.uuid
                event.stopPropagation()
              }
            }, [
              m('td', [idx + 1]),
              m('td', [profile.name]),
              m('td', [profile.access_points.length]),
              m('td', [anyName_variable.name + (function() {return (profile.access_points.length - anyName_variable.count > 0) ? ' ...' : ''})()]),
            ])
        }),
        m('tr', {
              onclick: event => {
                this.selectedProfile_ = this.newProfile_.uuid
                event.stopPropagation()
              }
            }, [
                this.selectedProfile_ === this.newProfile_.uuid ?
                m('td', {colspan: 4}, m(AccessProfileEdit, {
                  profile: this.newProfile_,
                  access_points: this.points_,
                  schedules: this.schedules_,
                  on_created_cb: () => {
                    this.profiles_.push(this.newProfile_)
                    this.newProfile_ = new AccessProfileModel()
                    m.redraw()
                  }
                })) :
                m('th.text-center', {colspan: 4}, ['Создать новый профиль'])
            ])
        ])
      ])
  }

  drawProfiles() {
    const element = document.getElementById('access_profiles_list');
    if (!element) { return }
    m.mount(element, {
      view: () => {
        return this.tableView_ ? this.createProfilesTable() : this.createProfilesCards()
      }
    })
  }

  oncreate() {
    m.mount(document.getElementById('profile_list_status_container'), this.status_);

    document.addEventListener('mousedown', this.onMouseDown_);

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

        this.filterProfiles()
        this.drawProfiles()
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login') }
        this.status_.error = `Ошибка при загрузке данных: ${err.message}`
      })
  }
  onremove() {
    document.removeEventListener('mousedown', this.onMouseDown_)
  }

  view() {
    return  m('.row', m('.col-12', [
      m('#profile_list_status_container'),
      m('nav.navbar.navbar-light.bg-light.navbar-expand-lg.mb-4.py-3.shadow', [
        m('.form-row', [
          m('.col-auto', [
            this.tableView_ ?
              m('button.btn.btn-outline-dark.mr-3', { onclick: () => { this.tableView_ = false; sessionStorage.setItem('access_point_list_table_view', this.tableView_.toString()) } }, m('i.fa.fa-table')):
              m('button.btn.btn-outline-dark.mr-3', { onclick: () => { this.tableView_ = true; sessionStorage.setItem('access_point_list_table_view', this.tableView_.toString()) } }, m('i.fa.fa-bars')),
            ]),
          m('.col-auto', [
            m('select.custom-select', {
              value: this.filterPoints_ === null ? '__$all_points$__' : this.filterPoints_,
              onchange: m.withAttr('value', value => {
                if (value === '__$all_points$__') { this.filterPoints_ = null }
                else { this.filterPoints_ = value }
                this.filterProfiles()
              })
            },
             [
                m('option', { value: '__$all_points$__', selected: this.filterPoints_ === null }, 'все точки прохода'),
                this.points_.map(point => m('option', { value: point.uuid, selected: point.name === this.filterPoints_ }, `${point.name}`))
              ])
            ])
          ])
        ]),
      m('#access_profiles_list')
      ])
    )
  }
}
