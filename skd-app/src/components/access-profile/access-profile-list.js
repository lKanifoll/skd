'use strict'
import m from 'mithril'
import getUuid from 'uuid/v1'
import AccessProfileModel from '../../models/access-profile'
import AccessPointModel from '../../models/access-point'
import ScheduleModel from '../../models/schedule'
import ConfirmDialog from '../confirm-dialog'
import Status from '../status'
import AccessProfileEdit from './access-profile-edit'

export default class AccessProfileList {
  constructor() {
    this.profiles_ = []
    this.points_ = []
    this.schedules_ = []
    this.status_ = new Status()
  }

  getPointById(uuid) {
    return this.points_.find(point => point.uuid === uuid)
  }

  getScheduleById(uuid) {
    return this.schedules_.find(schedule => schedule.uuid === uuid)
  }

  oncreate() {
    m.mount(document.getElementById('profile_list_status_container'), this.status_)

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
        if (err.status === 401) { return m.route.set('/login') }
        this.status_.error = `Ошибка при загрузке данных: ${err.message}`
      })
  }

  deleteProfile(profile) {
    profile.delete()
      .then(() => {
        this.profiles_ = this.profiles_.filter(item => { return item.uuid !== profile.uuid })
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login') }
        this.status_.error = `Ошибка при удалении профиля: ${err.message}`
      })
  }

  createTagsList(mTagPoints) {
    if (!mTagPoints) { return null }
    const ret = []
    mTagPoints.forEach((points, tag) => {
      const id = getUuid()
      ret.push(m('.card', { key: `tag_${id}` }, [
        m(`.card-header#heading_${id}`, m('button.btn.btn-link.collapsed', {
          'data-toggle': 'collapse',
          'data-target': `#collapse_${id}`,
          'aria-expanded': 'false',
          'aria-controls': `collapse_${id}`
        }, tag)),
        m(`.collapse#collapse_${id}`, { 'aria-labelledby': `heading_${id}` }, [
          m('ul.list-group', [
            points.map(point => {
              const schedule = this.getScheduleById(point.schedule_uuid)
              return m('li.list-group-item', { key: point.point.uuid }, [
                m('p.font-weight-bold', `${point.point.name}:`),
                m('p', `${point.point.terraA} <-> ${point.point.terraB}`),
                m('p', [
                   schedule ?
                    [
                      m('span.text', 'по расписанию '),
                      m('a.badge.badge-success', {
                        href: `/admin/schedules/${schedule.uuid}`, oncreate: m.route.link
                      }, `${schedule.name}`)
                    ] :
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

  saveProfile(profile) {
    profile.save()
      .then(() => {
        profile.editing = false
      })
      .catch(err => {
        if (err.status_ === 401) { return m.route.set('/login') }
        profile.status.error = `Ошибка при сохранении данных: ${err.message}`
      })
  }

  createProfileCard(profile) {
    return m('.card.shadow.mb-4', { key: profile.uuid }, [
      m('.card-header', [
        m('.row.align-items-center', [
          m('.col', m('h5', profile.name)),

          // Control buttons
          m('.col.text-right', [
            profile.editing ?
              m('button.btn.btn-outline-dark.mr-1', {
                type: 'button',
                onclick: () => { this.saveProfile(profile) }
              }, m('i.fa.fa-save')) :
              m('button.btn.btn-outline-dark.mr-1', {
                type: 'button',
                onclick: () => { profile.editing = true }
              }, m('i.fa.fa-edit')),
            m('button.btn.btn-outline-danger', {
              type: 'button',
              'data-toggle': 'modal',
              'data-target': '#delete_profile_' + profile.uuid,
              onclick: () => {
                m.mount(document.getElementById('confirm_delete_dialog'), {
                  view: () => {
                    return m(ConfirmDialog, {
                      question: `Вы действительно хотите удалить ${profile.name}?`,
                      on_confirm_cb: () => { this.deleteProfile(profile) },
                      id: 'delete_profile_' + profile.uuid
                    })
                  }
                })
              }
            }, m('i.fa.fa-trash'))
          ]),

        ])
      ]), // card-header
        m(`.card-body`, m(`#${profile.uuid}_card_body`, [
          profile.editing ? m(AccessProfileEdit, { profile: profile }) : this.createTagsList(profile.mTagPoints)
        ]))
    ])
  }

  view() {
    return m(`.container#access_profiles_list`, [
      m('#profile_list_status_container'),
      this.profiles_.map(profile => this.createProfileCard(profile)),
      m('#confirm_delete_dialog')
    ])
  }
}
