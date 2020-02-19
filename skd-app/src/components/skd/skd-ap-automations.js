import m from 'mithril'
import Status from '../status'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import AccessPointsAutomationModel from '../../models/access-points-automation'
import DeviceModel from '../../models/device'
import validator from 'validator'
import jquery from 'jquery'

export default class SkdApAutomation {
  constructor() {
    this.status_ = new Status()
    this.mPoints_ = {}
    this.loading_ = false
    this.autos_ = []
    this.newAuto_ = new AccessPointsAutomationModel()
    this.mSubs_ = {}
    this.ctls_ = []
  }

  oncreate() {
    m.mount(document.getElementById('skd_ap_automation_status'), this.status_)

    this.loading_ = true
    AccessPointsFactory.loadAll()
      .then(points => {
        points.forEach(point => this.mPoints_[point.uuid] = point.name)
        return AccessPointsAutomationModel.loadAll()
      })
      .then(autos => {
        this.autos_ = autos
        const points = Object.keys(this.mPoints_)
        autos.forEach(auto => auto.selected_point = points.find(point => !auto.access_points.find(uuid => uuid === point)))
        this.newAuto_.selected_point = points.length ? points[0] : undefined
        return DeviceModel.loadControllersList()
      })
      .then(ctls => {
        this.ctls_ = ctls
        ctls.sort()
        ctls.forEach(ctl => this.mSubs_[ctl] = null)
        return this.loadUsedDevices()
      })
      .then(() => {
        this.loading_ = false
        m.redraw()
      })
      .catch(err => {
        this.onError(err, `Ошибка при загрузке данных: ${err.message}`)
        this.loading_ = false
      })
  }

  async loadUsedDevices() {
    for (let auto of this.autos_) {
      try {
        if (!auto.sensor) { continue }
        const uuid = auto.sensor.split(':')[0]
        if (!validator.isUUID(uuid)) { continue }
        const dev = await DeviceModel.load(uuid)
        auto.ctl = dev.controller
        await this.getDevices(auto.ctl)
      } catch (err) {
        if (err.status !== 404) { throw err }
      }
    }
  }

  async getDevices(ctl) {
    let subs = this.mSubs_[ctl]
    if (subs) { return subs }

    subs = []
    const devices = await DeviceModel.loadByController(ctl)
    devices.forEach(device => {
      device.subdevices.forEach(sub => {
        if (sub.type === 'input') { subs.push(sub) }
      })
    })

    this.mSubs_[ctl] = subs
    m.redraw()

    return subs
  }

  onError(err, message) {
    if (err.status === 401) { return m.route.set('/login', { redirect: '/skd/access_points_automations' }) }
    this.status_.error = message
  }

  onCreateNew() {
    this.newAuto_.create()
      .then(() => {
        this.autos_.push(this.newAuto_)
        this.newAuto_ = new AccessPointsAutomationModel()
        const points = Object.keys(this.mPoints_)
        this.newAuto_.selected_point = points.length ? points[0] : undefined
      })
      .catch(err => this.onError(err, `Ошибка при создании новой автоматизации: ${err}`))
  }

  onSave(auto) {
    auto.saving = true
    auto.save()
      .then(() => auto.saving = false)
      .catch(err => {
        this.onError(err, `Ошибка при сохранении "${auto.name}": ${err.message}`)
        auto.saving = false
      })
  }

  onDelete(auto) {
    auto.delete()
      .then(() => this.autos_ = this.autos_.filter(item => item !== auto))
      .catch(err => this.onError(err, `Ошибка при удалении: "${auto.name}": ${err.message}`))
  }

  crateAutoCard(auto) {
    return m('form.card.shadow.card-profile-point', { onsubmit: event => { event.preventDefault(); auto === this.newAuto_ ? this.onCreateNew() : this.onSave(auto) } }, [
      m('.card-header.form-inline.align-middle', [
        m('h5.flex-grow-1', auto.name),
        auto === this.newAuto_ ?
        m('button.btn.btn-outline-success', { type: 'submit' }, m('i.fas.fa-plus')) :
        [
          m('button.btn.btn-outline-dark.mr-1', { type: 'submit' }, auto.saving ? m('.spinner-grow.spinner-grow-sm') : m('i.far.fa-save')),
          m('button.btn.btn-outline-danger', { type: 'button', onclick: this.onDelete.bind(this, auto) }, m('i.fas.fa-trash-alt'))
        ]
      ]), // card-header
      m('.card-body', [

        // Name
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Имя')),
          m('input.form-control', {
            type: 'text',
            value: auto.name,
            oninput: m.withAttr('value', value => auto.name = value)
          })
        ]),

        // Sensor
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Датчик')),
          m('select.custom-select', {
            value: auto.ctl,
            onchange: m.withAttr('value', value => { auto.ctl = value; this.getDevices(auto.ctl) })
          }, [
            m('option', { value: '', selected: !auto.ctl }, 'Выберите контроллер'),
            this.ctls_.map(ctl => m('option', { value: ctl, selected: auto.ctl === ctl, key: ctl }, ctl))
          ]),
          auto.ctl ?
            m('select.custom-select', {
              value: auto.sensor,
              onchange: m.withAttr('value', value => auto.sensor = value)
            }, [
              m('option', { value: '', selected: !auto.sensor }, 'Выберите датчик'),
              (this.mSubs_[auto.ctl] || []).map(sub => {
                return m('option', { value: sub.id, selected: auto.sensor === sub.id, key: sub.id }, sub.description)
              })
            ]) : null
        ]),

        // Sensor type
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Тип датчика')),
          m('select.custom-select', {
            value: auto.sensor_type,
            onchange: m.withAttr('value', value => auto.sensor_type = value)
          }, [
            m('option', { value: 'NC', selected: auto.sensor_type === 'NC' || !auto.sensor_type }, 'Нормально замкнутый'),
            m('option', { value: 'NO', selected: auto.sensor_type === 'NO' }, 'Нормально разомкнутый')
          ])
        ]),

        // Acess point state
        m('.input-group', [
          m('.input-group-prepend', m('span.input-group-text', 'Сменить режим работы на')),
          m('select.custom-select', {
            value: auto.access_points_state,
            onchange: m.withAttr('value', value => auto.access_points_state = value)
          }, [
            m('option', { value: 'NORMAL', selected: auto.access_points_state === 'NORMAL' }, 'Дежурный'),
            m('option', { value: 'BLOCKED', selected: auto.access_points_state === 'BLOCKED' }, 'Заблокирована'),
            m('option', { value: 'BLOCKED_SIDE_A', selected: auto.access_points_state === 'BLOCKED_SIDE_A' }, 'Заблокирована сторона А'),
            m('option', { value: 'BLOCKED_SIDE_B', selected: auto.access_points_state === 'BLOCKED_SIDE_B' }, 'Заблокирована сторона В'),
            m('option', { value: 'UNBLOCKED', selected: auto.access_points_state === 'UNBLOCKED' }, 'Разблокирована'),
            m('option', { value: 'GUARDED', selected: auto.access_points_state === 'GUARDED' }, 'На охране'),
          ])
        ]),

        this.createApList(auto)

      ]) // card-body
    ]) // card
  }

  createApList(auto) {
    return m('.mt-2.text-center', [
      m('button.btn.btn-link.text-dark#' + auto.uuid + '_collapse_btn', {
        type: 'button',
        'data-toggle': 'collapse',
        'data-target': auto.uuid,
        'aria-controls': auto.uuid,
        'aria-expanded': false,
        onclick: () => { jquery('#' + auto.uuid).collapse('toggle'); auto.expanded = !auto.expanded }
      }, [
        auto.expanded ?
          [m('i.fas.fa-angle-double-up'), m('strong.mx-1', `Точки прохода (${auto.access_points.length})`), m('i.fas.fa-angle-double-up')] :
          [m('i.fas.fa-angle-double-down'), m('strong.mx-1', `Точки прохода (${auto.access_points.length})`), m('i.fas.fa-angle-double-down')],
        ]),

      // Added
      m('ul.list-group.collapse#' + auto.uuid, [

        // Added
        auto.access_points.map(point => {
          const name = this.mPoints_[point]
          if (name === undefined) { return null }

          return m('li.list-group-item.form-inline.text-left', [
            m('button.btn.btn-outline-danger.mr-2', {
              type: 'button',
              onclick: () => auto.access_points = auto.access_points.filter(item => item !== point)
            }, m('i.fas.fa-trash-alt')),
            name
          ])
        }),

        // New
        m('li.list-group-item.text-left', [
          m('.input-group', [
            m('.input-group-prepend', [
              m('button.btn.btn-outline-success', {
                type: 'button',
                disabled: !auto.selected_point,
                onclick: () => {
                  if (!auto.selected_point) { return }
                  auto.access_points.push(auto.selected_point)
                  auto.selected_point = Object.keys(this.mPoints_).find(key => !auto.access_points.find(uuid => uuid === key))
                }
              }, m('i.fas.fa-plus')),
            ]),
            m('select.custom-select', {
              value: auto.selected_point,
              onchange: m.withAttr('value', value => auto.selected_point = value)
            }, [
              Object.keys(this.mPoints_).map(key => {
                if (auto.access_points.find(point => point === key)) { return null }
                return m('option', { key: key, value: key, selected: auto.selected_point === key }, this.mPoints_[key])
              })
            ])

          ]) // input-group
        ]) // li

      ]) // ul
    ])
  }

  view() {
    return m('skd_ap_automation', [
      m('#skd_ap_automation_status'),
      this.loading_ ? m('.row.d-flex.justify-content-center.mb-4', m('.spinner-border.spinner-border-lg')) : null,
      m('.row', [
        this.autos_.map(auto => m('.col-lg-6', this.crateAutoCard(auto))),
        m('.col-lg-6', this.crateAutoCard(this.newAuto_))
      ])
    ])
  }
}
