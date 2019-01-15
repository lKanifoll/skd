'use strict'
import m from 'mithril'
import AccessProfileModel from '../models/access-profile'
import AccessPointModel from '../models/access-point'
import uuid from 'uuid/v1'
import ConfirmDialog from '../components/confirm-dialog'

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
    let points = []
    AccessPointModel.loadAll()
      .then(loaded => {
        points = loaded
        return AccessProfileModel.loadAll()
      })
      .then(profiles => {
        this.profiles_ = profiles
        this.profiles_.forEach(profile => {
          profile.points = points.filter(point => {
            return (profile.access_points.find(item => { return item === point.uuid }) !== undefined)
          })
          // Create tags to profiles map
          profile.mTagPoints = new Map()
          profile.points.forEach(point => {
            point.tags.forEach(tag => {
              let tagPoints = profile.mTagPoints.get(tag)
              if (tagPoints === undefined) {
                tagPoints = []
                profile.mTagPoints.set(tag, tagPoints)
              }
              if (tagPoints.find(tagPoint => { return tagPoint.uuid === point.uuid }) === undefined) {
                tagPoints.push(point)
              }
            })
          })

          profile.mTagPoints.set('Все точки прохода', profile.points)
        })
      })
      .catch(err => {
        this.error = `Ошибка при загрузке данных: ${err.message}`
      })
  }

  deleteProfile(profile) {
    profile.delete()
      .then(() => {
        this.profiles_ = this.profiles_.filter(item => { return item.uuid !== profile.uuid })
      })
      .catch(err => {
        this.error = `Ошибка при удалении профиля: ${err.message}`
      })
  }

  createTagsList(mTagPoints) {
    const ret = []
    mTagPoints.forEach((points, tag) => {
      const id = uuid()
      ret.push(m('div', { key: `tag#${id}`, class: 'card' }, [
        m('div', { class: 'card-header', id: `heading${id}` }, m('button', {
          class: 'btn btn-link collapsed',
          'data-toggle': 'collapse',
          'data-target': `#collapse${id}`,
          'aria-expanded': 'false',
          'aria-controls': `collapse${id}`
        }, tag)),
        m('div', { id: `collapse${id}`, class: 'collapse', 'aria-labelledby': `heading${id}` }, [
          m('ul', { class: 'list-group' }, [
            points.map(point => {
              return m('li', { key: point.uuid ,class: 'list-group-item' }, [
                m('p', { class: 'font-weight-bold' }, `${point.name}:`),
                m('p', `${point.terraA} <-> ${point.terraB}`)
              ])
            })
          ])
        ])
      ]))
    })

    return ret
  }

  createProfileCard(profile) {
    return m('div', { key: profile.uuid, class: 'card' }, [
      m('div', { class: 'card-header' }, [
        m('div', { class: 'container' }, m('div', { class: 'row' }, [
          m('div', { class: 'col' }, m('h5', { class: 'align-middle' }, profile.name)),
          m('div', { class: 'col text-right' }, m('div', { class: 'btn-group' }, [
            m('button', {
              type: 'button',
              class: 'btn btn-outline-dark float-right',
              onclick: () => { m.route.set(`/access_profiles/${profile.uuid}`) }
            }, 'Редактировать'),
            m('button', {
              type: 'button',
              class: 'btn btn-outline-danger float-right',
              'data-toggle': 'modal',
              'data-target': '#deleteProfile',
              onclick: () => {
                m.mount(document.getElementById('confirm_delete_dialog'), {
                  view: () => {
                    return m(ConfirmDialog, {
                      question: `Вы действительно хотите удалить ${profile.name}?`,
                      on_confirm_cb: () => { this.deleteProfile(profile) },
                      id: 'deleteProfile'
                    })
                  }
                })
              }
            }, 'Удалить')
          ])),
        ]))
      ]),
      m('div', { class: 'card-body' }, this.createTagsList(profile.mTagPoints))
    ])
  }

  view() {
    return m('access_profile_list', [
      this.status_,
      this.profiles_.map(profile => { return [ this.createProfileCard(profile), m('br')] }),
      m('div', { id: 'confirm_delete_dialog' })
    ])
  }
}
