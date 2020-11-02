'use strict'
import m from 'mithril'
import genUuid from 'uuid/v1'
import AccessProfileModel from '../../models/access-profile'
import AccessProfilePointsEdit from './access-profile-points-edit'
import ConfirmDialog from '../common/confirm-dialog'
import Status from '../status'

export default class AccessProfileEdit {
  constructor(vnode) {
    this.status_ = new Status()

    this.init(vnode)
    this.profile_.status = this.status_

    if (this.onCreatedCb_) { this.profile_.editing = true }
    this.profile_.editing = true
  }

  init(vnode) {
    this.profile_ = vnode.attrs.profile || new AccessProfileModel()
    this.schedules_ = vnode.attrs.schedules || []
    this.onSavedCb_ = vnode.attrs.on_saved_cb || (() => {})
    this.onDeletedCb_ = vnode.attrs.on_deleted_cb || (() => {})
    this.onCreatedCb_ = vnode.attrs.on_created_cb
    this.points_ = vnode.attrs.access_points || []
    this.status_.clear()
  }

  oncreate() {
    m.mount(document.getElementById(`${this.profile_.uuid}_profile_status`), this.status_)
  }

  onupdate(vnode) {
    if (vnode.attrs.profile !== this.profile_ || vnode.attrs.access_points !== this.points_ || vnode.attrs.schedules !== this.schedules_) {
      this.init(vnode)
      m.redraw()
    }
  }

  onAddedPointsChange(mPointsSchedules) {
    this.profile_.clearAccessPoints()
    Object.keys(mPointsSchedules).forEach(uuid => {
      this.profile_.addAccessPoint(uuid, mPointsSchedules[uuid])
    })
  }

  validate() {
    let ok = true

    if (!this.profile_.name) {
      document.getElementById(`${this.profile_.uuid}_name_input`).classList.add('is-invalid')
      ok = false
    }

    // Check non-existent schedules
    const nonexistent = this.profile_.access_points.find(ap => ap.schedule_uuid !== '' && this.schedules_.find(schedule => schedule.uuid === ap.schedule_uuid) === undefined)
    if (nonexistent) { ok = false; alert(`nonexistent: ${nonexistent.uuid} -> ${nonexistent.schedule_uuid}`) }

    return ok
  }

  saveProfile() {
    if (!this.validate()) { return }

    m.render(document.getElementById(`${this.profile_.uuid}_save_btn`), m('.spinner-grow.spinner-grow-sm'))
    this.profile_.save()
      .then(() => {
        this.onSavedCb_()
        m.render(document.getElementById(`${this.profile_.uuid}_save_btn`), m('i.far.fa-save'))
      }).catch(err => {
        if (err.status_ === 401) { return m.route.set('/login') }
        this.status_.error = `Не удалось сохранить изменения: ${err.message}`
        m.render(document.getElementById(`${this.profile_.uuid}_save_btn`), m('i.far.fa-save'))
      })
  }

  createProfile() {
    if (!this.validate()) { return }

    this.profile_.create()
      .then(() => {
        // this.profile_.editing = false
        this.onCreatedCb_()
      }).catch(err => {
        if (err.status_ === 401) { return m.route.set('/login') }
        this.status_.error = `Не удалось создать профиль: ${err.message}`
      })
  }

  deleteProfile() {
    this.profile_.delete()
      .then(() => {
        this.onDeletedCb_()
      })
      .catch(err => {
        if (err.status_ === 401) { return m.route.set('/login') }
        this.status_.error = `Не удалось удалить профиль: ${err.message}`
      })
  }

  createTagsList(mTagPoints) {
    if (!mTagPoints) { return null }
    const ret = []
    mTagPoints.forEach((points, tag) => {
      const id = genUuid()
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
              const schedule = this.schedules_.find(schedule => schedule.uuid === point.schedule_uuid)
              return m('li.list-group-item', { key: point.point.uuid }, [
                m('p.font-weight-bold', `${point.point.name}:`),
                m('p', point.point.migration_path),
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

  createControlButtons() {
    if (this.onCreatedCb_) {
      return m('button.btn.btn-outline-success', { type: 'submit', onmousedown: event => event.stopPropagation() }, m('i.fa.fa-plus'))
    }

    return m('div', [
      this.profile_.editing ?
        m(`button.btn.btn-outline-dark.mr-1#${this.profile_.uuid}_save_btn`, { type: 'submit', onmousedown: event => event.stopPropagation() }, m('i.far.fa-save')) :
        m('button.btn.btn-outline-dark.mr-1', {
          type: 'button',
          onclick: () => { this.profile_.editing = true }
        }, m('i.fa.fa-edit')),
      m('button.btn.btn-outline-danger', {
        title: 'Удалить профиль доступа',
        type: 'button',
        'data-toggle': 'modal',
        'data-target': '#delete_profile_' + this.profile_.uuid,
        onclick: () => {
          m.mount(document.getElementById(`${this.profile_.uuid}_delete_dialog`), {
            view: () => {
              return m(ConfirmDialog, {
                question: `Вы действительно хотите удалить ${this.profile_.name}?`,
                on_confirm_cb: () => { this.deleteProfile() },
                id: 'delete_profile_' + this.profile_.uuid
              })
            }
          })
        },
        onmousedown: event => event.stopPropagation()
      }, m('i.fas.fa-trash-alt'))
    ])
  }

  view() {
    return m('form.card.card-profile-point', {
      key: this.profile_.uuid,
      // id: 'card_'+this.profile_.uuid,
      onsubmit: () => { this.onCreatedCb_ ? this.createProfile() : this.saveProfile(); return false }
    }, [
      m('.card-header', [
        m('.row.align-items-center', [
          this.onCreatedCb_ ?
            m('.col', m('h5', `Новый профиль "${this.profile_.name}"`)) :
            m('.col', m('h5', this.profile_.name)),
          // Control buttons
          m('.col.text-right', this.createControlButtons()),
        ])
      ]), // card-header
        m(`.card-body`, m(`#${this.profile_.uuid}_card_body`, [
          m(`#${this.profile_.uuid}_profile_status`),

          // this.profile_.editing ?
            m('div', [
              m('.input-group.mb-3', [
                m('.input-group-prepend', m('span.input-group-text', 'Имя')),
                m('input.form-control', {
                  id: `${this.profile_.uuid}_name_input`,
                  type: 'text',
                  placeholder: 'Введите имя',
                  value: this.profile_.name,
                  oninput: event => {
                    this.profile_.name = event.target.value
                    if (event.target.value) {
                      event.target.classList.remove('is-invalid')
                    }
                  }
                })
              ]),
              m('h6', { style: this.points_.length ? '' : 'display: none' }, 'Расписание точек прохода'),
              m(AccessProfilePointsEdit, {
                schedules: this.schedules_,
                access_points: this.points_,
                added_points_schedules: this.profile_.access_points,
                on_error_callback: err => { this.status_.error = err },
                on_added_points_change_callback: addedPoints => { this.onAddedPointsChange(addedPoints) }
              }),
            ]),
          m(`#${this.profile_.uuid}_delete_dialog`)
        ]))
    ])
  }
}
