import m from 'mithril'
import jquery from 'jquery'
import genUuid from 'uuid/v1'
import AccessPointModel from '../../models/access-point-v2/access-point'
import FormGenerator from '../access-point-v2/render/render'
import AuthService from '../../services/auth'
import Util from '../../utils/util'
import defaultValues from '../../models/access-point-v2/default-values'

const TYPES = {
  single: 'single',
  double: 'double',
  turnstile: 'turnstile',
  turnstile_with_card_box: 'turnstile_with_card_box',
  mantrap: 'mantrap',
  barrier: 'barrier',
  lift: 'lift',
}

export default class CreateApDialog {
  constructor() {
    this.device_ = null
    this.point_ = null
    this.readers_ = []
    this.inputs_ = []
    this.locks_ = []
    this.zonesDir_ = []
    this.buildingsDir_ = []
    this.onClose_ = (() => {})
    this.schemes = {}
  }

  oninit(vnode) {
    this.loadAllAP()
    this.loadSchemes()
    this.device_ = vnode.attrs.device || {}
    this.onClose_ = vnode.attrs.on_close || (() => {})
    this.onUpdate_ = vnode.attrs.on_update || (() => {})
    const newuuid = genUuid()
    this.point_ = {
      name: `Новая точка прохода ${newuuid}`,
      state: 'NORMAL',
      type: 'single',
      privilege: 1,
      uuid: newuuid,
      controller: this.device_.data_.controller
    }

    this.device_.subdevices.forEach(sub => {
      switch (sub.type) {
        case 'reader': this.readers_.push(sub); break
        case 'input': this.inputs_.push(sub); break
        case 'lock': this.locks_.push(sub); break
        default: break
      }
    })
    this.devicesByController = {
      [this.device_.data_.controller]: {
        input: this.inputs_.map(item => this.devicePattern(item)),
        reader: this.readers_.map(item => this.devicePattern(item)),
        lock: this.locks_.map(item => this.devicePattern(item))
      }
    }
    this.setupSingle()
  }

  devicePattern(device) {
    const data = device.data_
    const dev = device.device_.data_

    return {
      access_point: data.access_point,
      type: data.type,
      controller: dev.controller,

      html_name: `${dev.name} -> ${data.name} (адрес ${data.address})`,
      redis_value: `${dev.uuid}:${data.address}`
    }
  }

  async loadSchemes() {
    for (const type in TYPES) {
      await AccessPointModel.loadApScheme(type).then(data => {
        this.schemes[type] = data.message
      })
    }
    this.render = new FormGenerator(this.schemes.single, this.point_, this.devicesByController, this.terras, true, this)
  }

  async loadAllAP() {
    m.request({
      method: 'GET',
      url: '/api/v1/access_points',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(data => {
        this.apList = data
        this.getTerras()
      })
  }

  getRequiredProps() {
    return {
      single: ['remote_button', 'reader', 'button', 'terra', 'lock', 'open_sensor', 'identification_method'],
      double: ['remote_button', 'side_a_reader', 'side_b_reader', 'side_a_terra', 'side_b_terra', 'side_a_apb',
        'side_b_apb', 'open_sensor', 'lock', 'side_a_identification_method', 'side_b_identification_method'],
      turnstile: ['side_a_reader', 'side_b_reader', 'side_a_terra', 'side_b_terra', 'side_a_apb', 'side_b_apb',
        'side_a_lock', 'side_b_lock', 'side_a_open_sensor', 'side_b_open_sensor', 'side_a_remote_button',
        'side_b_remote_button', 'side_a_identification_method', 'side_b_identification_method'],
      turnstile_with_card_box: ['side_a_reader', 'side_b_reader', 'side_b_card_box_reader', 'side_b_card_box_lock',
        'side_b_card_box_sensor', 'card_box_type', 'side_a_terra', 'side_b_terra', 'side_a_apb', 'side_b_apb',
        'side_a_lock', 'side_b_lock', 'side_a_open_sensor', 'side_b_open_sensor', 'side_a_remote_button',
        'side_b_remote_button', 'side_a_identification_method', 'side_b_identification_method'],
      mantrap: ['side_a_reader', 'side_inner_reader', 'access_confirmed_relay', 'side_b_reader', 'side_b_card_box_reader',
        'side_b_card_box_lock', 'side_b_card_box_sensor', 'card_box_type', 'side_a_terra', 'side_b_terra', 'side_a_apb',
        'side_b_apb', 'side_a_lock', 'side_b_lock', 'side_a_open_sensor', 'side_b_open_sensor', 'side_a_remote_button',
        'side_b_remote_button', 'side_a_identification_method', 'side_inner_identification_method', 'side_b_identification_method'],
      barrier: ['side_a_reader', 'side_b_reader', 'side_a_terra', 'side_b_terra', 'side_a_apb', 'side_b_apb', 'up_lock',
        'down_lock', 'side_a_sensor', 'side_b_sensor', 'open_sensor', 'remote_button', 'inside_remote_button', 'deny_remote_button',
        'side_a_identification_method', 'side_b_identification_method'],
      lift: ['reader', 'side_inner_open_sensor', 'access_confirmed_relay', 'terra', 'identification_method', 'floors']
    }
  }

  async createNewAccessPoint() {
    const requiredParams = this.getRequiredProps()[this.point_.type]
    requiredParams.forEach(item => {
      if (!this.point_[item]) {
        this.point_[item] = defaultValues[item]
      }
    })
    m.request({
      method: 'POST',
      url: `/api/v1/access_points/${this.point_.type}`,
      data: this.point_,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    }).then(() => {
      jquery(`#${this.device_.uuid}_create_ap_dialog`).modal('hide')
      const element = document.getElementById('success_save_message')
      if (element) {
        element.style.display = 'block'
        setTimeout(() => { element.style.display = 'none' }, 5000)
      }
      this.onUpdate_()
    }).catch((err) => {
      const element = document.getElementById('danger_save_message')
      if (element) {
        element.textContent = err
        element.style.display = 'block'
        setTimeout(() => {
          element.style.display = 'none'
        }, 5000)
      }
      if (err.status === 401) { m.route.set('/login') }
    })
  }

  getTerras() {
    const zones = []
    const floors = []
    const buildings = []
    this.apList.forEach((item) => {
      if (item.terra) {
        const values = item.terra.split(':')
        zones.push(values[0])
        floors.push(values[1])
        buildings.push(values[2])
      }
      if (item.side_a_terra) {
        const values = item.side_a_terra.split(':')
        zones.push(values[0])
        floors.push(values[1])
        buildings.push(values[2])
      }
      if (item.side_b_terra) {
        const values = item.side_b_terra.split(':')
        zones.push(values[0])
        floors.push(values[1])
        buildings.push(values[2])
      }
    })
    this.terras = { zones: [...new Set(zones)].filter(item => item), floors: [...new Set(floors)].filter(item => item), buildings: [...new Set(buildings)].filter(item => item) }
  }

  onupdate(vnode) {
    const device = vnode.attrs.device || {}
    this.onClose_ = vnode.attrs.on_close || (() => {})
    this.onUpdate_ = vnode.attrs.on_update || (() => {})
    if (this.device_.uuid !== device.uuid) {
      this.oninit(vnode)
      m.redraw()
    }
  }

  oncreate() {
    const element = jquery(`#${this.device_.uuid}_create_ap_dialog`)
    element.modal('show')
    element.on('hidden.bs.modal', () => this.onClose_(this.point_))
  }

  findSubdevice(subs, addr1, addr2) {
    let sub = subs.find(reader => reader.address === addr1)
    if (sub && addr2) { if (sub.access_point) { sub = subs.find(reader => reader.address === addr2) } }
    return sub && !sub.access_point ? sub.id : ''
  }

  setupSingle() {
    this.point_.reader = this.findSubdevice(this.readers_, '/reader/0', '/reader/1')
    this.point_.button = this.findSubdevice(this.inputs_, '/input/1', '/input/4')
    this.point_.lock = this.findSubdevice(this.locks_, '/output/0', '/output/1')
    this.point_.open_sensor = this.findSubdevice(this.inputs_, '/input/2', '/input/5')
  }

  setupLift() {
    this.point_.reader = this.findSubdevice(this.readers_, '/reader/0', '/reader/1')
    this.point_.button = this.findSubdevice(this.inputs_, '/input/1', '/input/4')
    this.point_.lock = this.findSubdevice(this.locks_, '/output/0', '/output/1')
    this.point_.open_sensor = this.findSubdevice(this.inputs_, '/input/2', '/input/5')
  }

  setupDouble() {
    this.point_.side_a_reader = this.findSubdevice(this.readers_, '/reader/0')
    this.point_.side_b_reader = this.findSubdevice(this.readers_, '/reader/1')
    this.point_.lock = this.findSubdevice(this.locks_, '/output/0', '/output/1')
    this.point_.open_sensor = this.findSubdevice(this.inputs_, '/input/2', '/input/5')
  }

  setupTurnstile() {
    this.point_.side_a_reader = this.findSubdevice(this.readers_, '/reader/0')
    this.point_.side_b_reader = this.findSubdevice(this.readers_, '/reader/1')
    this.point_.side_a_lock = this.findSubdevice(this.locks_, '/output/0')
    this.point_.side_b_lock = this.findSubdevice(this.locks_, '/output/1')
    this.point_.side_a_open_sensor = this.findSubdevice(this.inputs_, '/input/2')
    this.point_.side_b_open_sensor = this.findSubdevice(this.inputs_, '/input/5')
  }

  setupMantrap() {
    this.point_.side_a_reader = this.findSubdevice(this.readers_, '/reader/0')
    this.point_.side_b_inner = this.findSubdevice(this.readers_, '/reader/2')
    this.point_.side_b_reader = this.findSubdevice(this.readers_, '/reader/1')
    this.point_.side_a_lock = this.findSubdevice(this.locks_, '/output/0')
    this.point_.side_b_lock = this.findSubdevice(this.locks_, '/output/1')
    this.point_.side_a_open_sensor = this.findSubdevice(this.inputs_, '/input/2')
    this.point_.side_inner_sensor = this.findSubdevice(this.inputs_, '/input/6')
    this.point_.side_b_open_sensor = this.findSubdevice(this.inputs_, '/input/5')
  }

  setupBarrier() {
    this.point_.side_a_reader = this.findSubdevice(this.readers_, '/reader/0')
    this.point_.side_b_reader = this.findSubdevice(this.readers_, '/reader/1')
    this.point_.up_lock = this.findSubdevice(this.locks_, '/output/0')
    this.point_.down_lock = this.findSubdevice(this.locks_, '/output/1')
    this.point_.side_a_sensor = this.findSubdevice(this.inputs_, '/input/2')
    this.point_.side_b_sensor = this.findSubdevice(this.inputs_, '/input/5')
  }

  onTypeChanged(type) {
    switch (type) {
      case 'single': this.setupSingle(); break
      case 'lift': this.setupLift(); break
      case 'double': this.setupDouble(); break
      case 'turnstile':
      case 'turnstile_with_card_box': this.setupTurnstile(); break
      case 'mantrap': this.setupMantrap(); break
      case 'barrier': this.setupBarrier(); break
      default: break
    }
    this.render = new FormGenerator(this.schemes[type], this.point_, this.devicesByController, this.terras, true, this)
    m.redraw()
  }

  view() {
    return m('.modal', { tabindex: -1, role: 'dialog', id: `${this.device_.uuid}_create_ap_dialog` }, [
      m('.modal-dialog.modal-lg', { role: 'document' }, [
        m('.modal-content', [
          m('.modal-header', [
            m('h5.modal-title', `Точка прохода на основе устройства ${this.device_.name}`),
            m('button.button.close', { type: 'button', 'data-dismiss': 'modal' }, m('span', { 'aria-hidden': 'true' }, m('i.fas.fa-times')))
          ]),
          m('.modal-body', this.render ? this.render.renderForm() : null) // modal-body
        ]) // modal-content
      ]) // modal-dialog
    ]) // modal
  }
}
