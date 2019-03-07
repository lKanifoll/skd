'use strict'
import m from 'mithril'
import getUuid from 'uuid/v1'
import AccessProfileModel from '../models/access-profile'
import AccessPointModel from '../models/access-point'
import ScheduleModel from '../models/schedule'
import ConfirmDialog from '../components/confirm-dialog'

export default class AccessProfileList {
  constructor() {
    this.profiles_ = []
    this.points_ = []
    this.schedules_ = []
  }

  set success(message) {
    m.render(document.getElementById('profile_list_status_container'), m('.alert.alert-success', { role: 'alert' }, message))
  }

  set error(message) {
    m.render(document.getElementById('profile_list_status_container'), m('.alert.alert-danger', { role: 'alert' }, message))
  }

  getPointById(uuid) {
    return this.points_.find(point => point.uuid === uuid)
  }

  getScheduleById(uuid) {
    return this.schedules_.find(schedule => schedule.uuid === uuid)
  }

  oncreate() {
    AccessPointModel.loadAll()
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
        if (profiles.length === 0) {
          this.success = 'Нет профилей'
          return
        }

        this.profiles_.forEach(profile => {
          // Create access ponts territories tags to profiles map
          profile.mTagPoints = new Map()
          const allProfilePoints = []
          profile.access_points.forEach(ap => {
            const point = this.getPointById(ap.uuid)
            if (!point) { return }

            const pointData = { point: point, schedule_uuid: ap.schedule_uuid }
            allProfilePoints.push(pointData)
            point.tags.forEach(tag => {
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

          profile.mTagPoints.set('Все точки прохода', allProfilePoints)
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
    if (!mTagPoints) { return null }
    const ret = []
    mTagPoints.forEach((points, tag) => {
      const id = getUuid()
      ret.push(m('div', { key: `tag_${id}`, class: 'card' }, [
        m('div.card-header', { id: `heading${id}` }, m('button', {
          class: 'btn btn-link collapsed',
          'data-toggle': 'collapse',
          'data-target': `#collapse${id}`,
          'aria-expanded': 'false',
          'aria-controls': `collapse${id}`
        }, tag)),
        m('div', { id: `collapse${id}`, class: 'collapse', 'aria-labelledby': `heading${id}` }, [
          m('ul.list-group', [
            points.map(point => {
              const schedule = this.getScheduleById(point.schedule_uuid)
              return m('li', { key: point.point.uuid ,class: 'list-group-item' }, [
                m('p', { class: 'font-weight-bold' }, `${point.point.name}:`),
                m('p', `${point.point.terraA} <-> ${point.point.terraB}`),
                m('p', [
                   schedule ?
                    [m('span.text', 'по расписанию '),
                    m('a.badge.badge-success', { href: `/schedules/${schedule.uuid}`, oncreate: m.route.link }, `${schedule.name}`)]:
                    m('span.text.text-danger', 'расписание не назначено')
                ])
              ])
            })
          ])
        ])
      ])) // push
    })

    return ret
  }

  createProfileCard(profile) {
    return m('div', { key: profile.uuid, class: 'card' }, [
      m('.card-header', [
        m('.container', m('div.row.align-middle', [
          m('.col', m('h5', profile.name)),
          m('.col.text-right', m('.btn-group', [
            m('button.btn.btn-outline-dark.float-right', {
              type: 'button',
              onclick: () => { m.route.set(`/access_profiles/${profile.uuid}`) }
            }, 'Редактировать'),
            m('button.btn.btn-outline-danger.float-right', {
              type: 'button',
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
      m('.card-body', this.createTagsList(profile.mTagPoints))
    ])
  }

  view() {
    return m('access_profile_list', [
      m('#profile_list_status_container'),
      this.profiles_.map(profile => { return [ this.createProfileCard(profile), m('br')] }),
      m('div', { id: 'confirm_delete_dialog' })
    ])
  }
}
