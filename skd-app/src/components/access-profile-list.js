'use strict'
import m from 'mithril'
import AccessProfileModel from '../models/access-profile'

export default class AccessProfileList {
  constructor() {
    this.profiles_ = []
    this.status_ = m('')
  }

  set error(message) {
    this.status_ = m('div', { class: 'alert alert-danger', role: 'alert' }, message)
  }

  set success(message) {
    this.status_ = m('div', { clas: 'alert alert-success', role: 'alert' }, message)
  }

  oncreate() {
    AccessProfileModel.loadAll()
      .then(profiles => {
        this.profiles_ = profiles
      })
      .catch(err => {
        this.error = err.message
      })
  }

  createProfileCard(profile) {
    return m('div', { key: profile.uuid, class: 'card' }, [
      m('div', { class: 'card-header' }, m('p', profile.name)),
      m('ul', { class: 'list-group' }, [
        profile.access_points.map(point => {
          return m('li', { key: point ,class: 'list-group-item' }, point)
        })
      ])
    ])
  }

  view() {
    return m('access_profile_list', [
      this.status_,
      this.profiles_.map(profile => { return createProfileCard(profile) })
    ])
  }
}
