import m from 'mithril'
import validator from 'validator'
import Status from '../status'
import AccessPoints from '../../models/access-point-v2/access-point'
import AccessPointsAutomationModel from '../../models/access-points-automation'
import DeviceModel from '../../models/device'
import TextInput from '../common/controls/text-input'
import SelectInput from '../common/controls/select-input'
import BooleanSelect from '../common/controls/boolean-select'
import MultiSelect from '../common/controls/multi-select'
import CustomDialog from '../common/custom-dialog'

export default class SkdApAutomation {
  constructor() {
    this.status_ = new Status()
    this.mPoints_ = {}
    this.listPoints = []
    this.loading_ = false
    this.autos_ = []
    this.newAuto_ = new AccessPointsAutomationModel()
    this.mSubs_ = {}
    this.ctls_ = []

    this.deleteDialog_ = {
      header: 'Вы действительно хотите удалить "#####"?',
      body: null
    }
  }

  oncreate() {
    m.mount(document.getElementById('skd_ap_automation_status'), this.status_)

    this.loading_ = true
    AccessPoints.loadAll()
      .then(points => {
        points.forEach(point => { this.mPoints_[point.uuid] = point.name })
        this.listPoints = points
        return AccessPointsAutomationModel.loadAll()
      })
      .then(autos => {
        this.autos_ = autos
        const points = Object.keys(this.mPoints_)
        autos.forEach(auto => { auto.selected_point = points.find(point => !auto.access_points.find(uuid => uuid === point)) })
        this.newAuto_.selected_point = points.length ? points[0] : undefined
        return DeviceModel.loadControllersList()
      })
      .then(ctls => {
        this.ctls_ = ctls
        ctls.sort()
        ctls.forEach(ctl => { this.mSubs_[ctl] = null })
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
    for (const auto of this.autos_) {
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
    if (err.status === 401) { m.route.set('/login', { redirect: '/skd/access_points_automations' }); return }
    this.status_.error = message
    m.redraw()
  }

  validate(auto) {
    if (auto.state_return_timout_sec !== undefined
        && (typeof auto.state_return_timout_sec !== 'number' || auto.state_return_timout_sec < 5)) {
      return false
    }

    if (auto.code && (auto.code.length === 1 || auto.code.length > 2)) { return false }

    return true
  }

  onCreateNew() {
    if (!this.validate(this.newAuto_)) { return }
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
    if (!this.validate(auto)) { return }
    auto.saving = true
    auto.save()
      .then(() => { auto.saving = false })
      .catch(err => {
        this.onError(err, `Ошибка при сохранении "${auto.name}": ${err.message}`)
        auto.saving = false
      })
  }

  onDelete(auto) {
    auto.delete()
      .then(() => { this.autos_ = this.autos_.filter(item => item !== auto) })
      .catch(err => this.onError(err, `Ошибка при удалении: "${auto.name}": ${err.message}`))
  }

  async showDeleteDialog(auto) {
    this.deleteDialog_.body = m(
      CustomDialog,
      {
        header: this.deleteDialog_.header.replace('#####', auto.name),
        confirmCb: async () => {
          await this.onDelete(auto)
          this.deleteDialog_.body = null
        },
        cancelCb: () => { this.deleteDialog_.body = null; m.redraw() }
      }
    )
  }

  getFallBackState(auto) {
    if (auto.return_to_initial_state) {
      return auto.state_return_timout_sec ? 'timer' : 'sensor'
    }

    return 'no'
  }

  crateAutoCard(auto) {
    return m('form.card.shadow.card-profile-point.mb-4', {
      onsubmit: event => { event.preventDefault(); if (auto === this.newAuto_) { this.onCreateNew() } else { this.onSave(auto) } }
    }, [
      m('.card-header.form-inline.align-middle', [
        m('h5.flex-grow-1', auto.name),
        (auto === this.newAuto_)
          ? m('button.btn.btn-outline-success', { type: 'submit' }, m('i.fas.fa-plus'))
          : [
            m('button.btn.btn-outline-dark.mr-1', { type: 'submit' }, auto.saving ? m('.spinner-grow.spinner-grow-sm') : m('i.far.fa-save')),
            m('button.btn.btn-outline-danger', { type: 'button', onclick: () => this.showDeleteDialog(auto) }, m('i.fas.fa-trash-alt'))
          ]
      ]), // card-header
      m('.card-body', [

        m('.mb-1', m(TextInput, { model: auto, model_prop: 'name', name: 'Имя' })),

        // Sensor
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Датчик')),
          m('select.custom-select', {
            value: auto.ctl,
            onchange: event => { auto.ctl = event.target.value; this.getDevices(auto.ctl) }
          }, [
            m('option', { value: '', selected: !auto.ctl }, 'Выберите контроллер'),
            this.ctls_.map(ctl => m('option', { value: ctl, selected: auto.ctl === ctl, key: ctl }, ctl))
          ]),
          auto.ctl
            ? m('select.custom-select', {
              value: auto.sensor,
              onchange: event => { auto.sensor = event.target.value }
            }, [
              m('option', { value: '', selected: !auto.sensor }, 'Выберите датчик'),
              (this.mSubs_[auto.ctl] || []).map(sub => m('option', { value: sub.id, selected: auto.sensor === sub.id, key: sub.id }, sub.description))
            ])
            : null
        ]),

        // Sensor type
        m('.mb-1', m(SelectInput, {
          model: auto,
          model_prop: 'sensor_type',
          name: 'Тип датчика',
          options: [{ value: 'NC', name: 'Нормально замкнутый' }, { value: 'NO', name: 'Нормально разомкнутый' }]
        })),

        m('.mb-1', m(BooleanSelect, {
          model: auto,
          model_prop: 'sensor_line_control',
          name: 'Контроль линии',
          true_name: 'Включен',
          false_name: 'Выключен',
        })),

        // Code
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Код активации')),
          m('input.form-control', {
            type: 'text',
            value: auto.code,
            oninput: event => {
              const value = event.target.value
              if (value.length > 2 || (value !== '' && !validator.isNumeric(value))) {
                event.target.classList.add('is-invalid')
              } else {
                const code = Number.parseInt(value, 10)
                auto.code = value === '' ? '' : code
                if (!value || (code > 9 && code < 100)) {
                  event.target.classList.remove('is-invalid')
                } else { event.target.classList.add('is-invalid') }
              }
            }
          }),
          m('.invalid-feedback', 'Введите целое число от 10 до 99 либо пустую строку')
        ]),

        // Access point state
        m('.mb-1', [
          m(SelectInput, {
            model: auto,
            model_prop: 'access_points_state',
            name: 'Сменить режим работы на',
            options: [
              { value: 'NORMAL', name: 'Дежурный' },
              { value: 'BLOCKED', name: 'Заблокирована' },
              { value: 'BLOCKED_SIDE_A', name: 'Заблокирована сторона А' },
              { value: 'BLOCKED_SIDE_B', name: 'Заблокирована сторона В' },
              { value: 'UNBLOCKED', name: 'Разблокирована' },
              { value: 'UNBLOCKED_SIDE_A', name: 'Разблокирована сторона А' },
              { value: 'UNBLOCKED_SIDE_B', name: 'Разблокирована сторона В' },
              { value: 'GUARDED', name: 'На охране' },
            ]
          }),
        ]),

        m('.input-group', [
          m('.input-group-prepend', m('span.input-group-text', 'Возвращать в исходный режим')),
          m('select.custom-select', {
            value: this.getFallBackState(auto),
            onchange: event => {
              switch (event.target.value) {
                case 'sensor':
                  auto.return_to_initial_state = true
                  auto.state_return_timout_sec = undefined
                  break
                case 'timer':
                  auto.return_to_initial_state = true
                  if (!auto.state_return_timout_sec) { auto.state_return_timout_sec = 30 }
                  break
                default: auto.return_to_initial_state = false
              }
            }
          }, [
            m('option', { value: 'sensor', selected: auto.return_to_initial_state && auto.state_return_timout_sec === undefined }, 'По датчику'),
            m('option', { value: 'timer', selected: auto.state_return_timout_sec !== undefined }, 'По таймеру'),
            m('option', { value: 'no', selected: !auto.return_to_initial_state }, 'Нет')
          ])
        ]),

        // Return timeout
        auto.state_return_timout_sec !== undefined
          ? m('.input-group.mt-1', [
            m('.input-group-prepend', m('span.input-group-text', 'Таймаут возврата в исходный режим, сек.')),
            m('input.form-control', {
              type: 'text',
              value: auto.state_return_timout_sec,
              oninput: event => {
                const value = event.target.value
                auto.state_return_timout_sec = value
                if (!value || !validator.isInt(value) || Number.parseInt(value, 10) < 5) {
                  event.target.classList.add('is-invalid')
                } else {
                  auto.state_return_timout_sec = Number.parseInt(value, 10)
                  event.target.classList.remove('is-invalid')
                }
              }
            }),
            m('.invalid-feedback', 'Введите целое число не меньше 5')
          ])
          : null,

        this.createApList(auto)

      ]) // card-body
    ]) // card
  }

  createApList(auto) {
    return m('.mt-2.text-center', [
      m(MultiSelect, {
        model: auto,
        model_prop: 'access_points',
        name: 'Точки прохода',
        options: this.listPoints.map(point => ({ value: point.uuid, name: point.name }))
      })
    ])
  }

  view() {
    return m('skd_ap_automation', [
      m('#skd_ap_automation_status'),
      this.loading_ ? m('.row.d-flex.justify-content-center.mb-4', m('.spinner-border.spinner-border-lg')) : null,
      m('.row', [
        this.autos_.map(auto => m('.col-lg-6', this.crateAutoCard(auto))),
        m('.col-lg-6', this.crateAutoCard(this.newAuto_))
      ]),
      this.deleteDialog_.body
    ])
  }
}
