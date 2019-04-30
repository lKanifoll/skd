'use strict'
import m from 'mithril'
import AccessProfileModel from '../../models/access-profile'
import AccessProfilePointsEdit from './access-profile-points-edit'
import Status from '../status'

export default class AccessProfileEdit {
  constructor(vnode) {
    this.profile_ = vnode.attrs.profile || new AccessProfileModel()
    this.status_ = new Status()
    this.profile_.status = this.status_
  }

  oncreate() {
    m.mount(document.getElementById(`${this.profile_.uuid}_profile_status`), this.status_)

    AccessProfileModel.loadById(this.profile_.uuid)
      .then(profile => {
        this.profile_ = profile
        m.mount(document.getElementById(`${this.profile_.uuid}_access_profile_points_edit`), {
          view: () => {
            return m(AccessProfilePointsEdit, {
              added_points_schedules: this.profile_.access_points,
              on_error_callback: err => { this.status_.error = err },
              on_added_points_change_callback: addedPoints => { this.onAddedPointsChange(addedPoints) }
            })
          }
        })
      })
      .catch(err => {
        if (err.status_ === 401) { return m.route.set('/login') }
        this.status_.error = `Не удалось загрузить данные профиля: ${err.message}`
      })
  }

  onAddedPointsChange(addedPoints) {
    this.profile_.clearAccessPoints()
    addedPoints.forEach(point => {
      let scheduleUuid = point.schedule_uuid
      if (!scheduleUuid) { scheduleUuid = '' }
      this.profile_.addAccessPoint(point.uuid, scheduleUuid)
    })
  }

  view() {
    // return m('.card.shadow.mb-4', { key: profile.uuid }, [
    //   m('.card-header', [
    //     m('.row.align-items-center', [
    //       m('.col', m('h5', profile.name)),
    //
    //       // Control buttons
    //       m('.col.text-right', [
    //         // profile.editing ?
    //         //   m('button.btn.btn-outline-dark.mr-1', {
    //         //     type: 'button',
    //         //     onclick: () => { this.saveProfile(profile) }
    //         //   }, m('i.fa.fa-save')) :
    //           m('button.btn.btn-outline-dark.mr-1', {
    //             type: 'button',
    //             onclick: () => { profile.editing = true }
    //           }, m('i.fa.fa-edit')),
    //         m('button.btn.btn-outline-danger', {
    //           type: 'button',
    //           'data-toggle': 'modal',
    //           'data-target': '#delete_profile_' + profile.uuid,
    //           onclick: () => {
    //             m.mount(document.getElementById(`confirm_delete_dialog`), {
    //               view: () => {
    //                 return m(ConfirmDialog, {
    //                   question: `Вы действительно хотите удалить ${profile.name}?`,
    //                   on_confirm_cb: () => { this.deleteProfile(profile) },
    //                   id: 'delete_profile_' + profile.uuid
    //                 })
    //               }
    //             })
    //           }
    //         }, m('i.fa.fa-trash'))
    //       ]),
    //
    //     ])
    //   ]), // card-header
    //     m(`.card-body`, m(`#${profile.uuid}_card_body`, [
    //       profile.editing ? m(AccessProfileEdit, { profile: profile }) : this.createTagsList(profile.mTagPoints)
    //     ]))
    // ])

    return m('access_profile_edit', [
      m(`#${this.profile_.uuid}_profile_status`),
      m('.input-group.mb-3', [
        m('.input-group-prepend', m('span.input-group-text', 'Имя')),
        m('input.form-control', {
          type: 'text',
          placeholder: 'Имя',
          value: this.profile_.name,
          oninput: m.withAttr('value', value => { this.profile_.name = value })
        })
      ]),
      m('h6', 'Точки прохода'),
      m(`#${this.profile_.uuid}_access_profile_points_edit`),
      m(`#confirm_delete_dialog`)
    ])
  }
}
