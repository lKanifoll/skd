import m from 'mithril'
import genUuid from 'uuid/v1'
import AccessPointModel from '../../../models/access-point-v2/access-point'
import FormGenerator from '../render/render'
import DeviceModel from '../../../models/device'
import VpnMember from '../../../models/vpn-members'
import AuthService from '../../../services/auth'
import Util from '../../../utils/util'

export default class AccessPointPage {
  constructor() {
    this.point = {}
    this.devices = {}
    this.controllers = []
    this.apList = []
  }

  async oninit() {
    await this.loadAllAP()
    await this.loadPointData(m.route.param('point'))
    await this.loadDevicesInfo()
  }

  onupdate() {
    m.redraw()
  }

  async loadDevicesInfo() {
    this.controllers = await VpnMember.loadAll().then(data => data.members.map(member => member.serial)).catch(() => [])
    await this.getDevices()
    this.sortDevicesByController(this.devices, this.controllers)
    if (this.point.type === 'barrier') { await this.getLprDevices() }
    this.render = new FormGenerator(this.scheme, this.point, this.sorted_devices_by_controller, this.terras)
    m.redraw()
  }

  async getLprDevices() {
    m.request({
      method: 'GET',
      url: '/api/v1/license_plate_recognition',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    }).then((data) => {
      this.sorted_devices_by_controller.lprDevices = data
      m.redraw()
    })
  }

  async loadPointData(uuid) {
    await AccessPointModel.loadByUuid(uuid).then(data => {
      this.point = data
      this.loadScheme(this.point.type)
      m.redraw()
    })
  }

  async loadScheme(type) {
    await AccessPointModel.loadApScheme(type).then(data => {
      this.scheme = data.message
      m.redraw()
    })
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
        m.redraw()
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

  sortDevicesByController(devices, controllers) {
    const result = {}

    const devicePattern = device => {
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

    const setDevicesByController = () => {
      Object.keys(devices).map(type => devices[type].forEach(device => {
        const controller = device.device_.controller
        const deviceType = device.data_.type
        if (!result[controller]) return
        if (result[controller][deviceType]) result[controller][deviceType].push(devicePattern(device))
        else result[controller][deviceType] = [devicePattern(device)]
      }))
    }

    controllers.forEach(controller => { result[controller] = {} })
    setDevicesByController()

    this.sorted_devices_by_controller = result
    m.redraw()
  }

  async getDevices() {
    const result = {
      readers: [],
      inputs: [],
      locks: []
    }
    const devices = await DeviceModel.loadAll()

    devices.forEach(device => {
      device.subdevices.forEach(subdev => {
        switch (subdev.type) {
          case 'reader': result.readers.push(subdev); break
          case 'button':
          case 'open_sensor':
          case 'input': result.inputs.push(subdev); break
          case 'lock': result.locks.push(subdev); break
          default: break
        }
      })
    })

    this.devices = result
    m.redraw()
  }

  renderBackBtn() {
    return m('button', {
      class: 'button btn btn-secondary btn-large mb-2',
      onclick: () => {
        sessionStorage.setItem('prevUrl', window.location.href)
        m.route.set('/skd/access_points')
      }
    }, 'К списку точек')
  }

  async deleteAccessPoint() {
    return m.request({
      method: 'DELETE',
      url: `/api/v1/access_points/${this.point.uuid}`,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => {
        this.hidePopup('confirm-deletion-modal')
        m.route.set('/skd/access_points')
      })
      .catch(err => {
        this.hidePopup('confirm-deletion-modal')
        if (err.status === 401) { m.route.set('/login') }
      })
  }

  clearPointDevices() {
    if (this.point.type === 'lift') this.clearAllFloorsDevices()
    for (const key in this.point) {
      if (typeof this.point[key] === 'string') {
        if (this.point[key].includes('reader')
        || this.point[key].includes('input')
        || this.point[key].includes('output')) {
          this.point[key] = ''
        }
      }
    }
  }

  clearAllFloorsDevices() {
    for (const floor_uuid in this.point.floors) {
      for (const key in this.point.floors[floor_uuid]) {
        if (typeof this.point.floors[floor_uuid][key] === 'string') {
          if (this.point.floors[floor_uuid][key].includes('reader')
              || this.point.floors[floor_uuid][key].includes('input')
              || this.point.floors[floor_uuid][key].includes('output')) {
            this.point.floors[floor_uuid][key] = ''
          }
        }
      }
    }
  }

  async copyAccessPoint() {
    const name = this.point.name
    this.point.uuid = genUuid()
    this.point.name = `Новая точка прохода на основе ${name}`
    this.point.controller = ''
    delete this.point.self_point
    this.clearPointDevices()
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: `/api/v1/access_points/${this.point.type}`,
        data: this.point,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => resolve())
        .catch(err => reject(err))
    })
  }

  hidePopup(id) {
    const element = document.getElementById(id)
    if (element) element.style.display = 'none'
  }

  renderDeleteWarningPopup() {
    return m('.access-point__confirm-window.access-point__delete-point-window', {
      id: 'confirm-deletion-modal',
      onclick: e => {
        const element = e.target
        if (e.target.classList.contains('access-point__delete-point-window')) element.style.display = 'none'
      }
    }, m('.access-point__confirm-window__block', [
      m('h2.access-point__confirm-window__block-action-name', 'Удаление точки'),
      m('p.access-point__confirm-window__block-text', [
        m('text', 'Вы действительно хотите удалить '),
        m('b', `${this.point.name}`),
        m('text', '?'),
      ]),
      m('.access-point__confirm-window__block-buttons', [
        m('button', {
          class: 'button btn btn-outline-secondary btn-large',
          onclick: () => {
            this.hidePopup('confirm-deletion-modal')
          }
        }, 'Отмена'),
        m('button', {
          class: 'button btn btn-outline-danger btn-large',
          onclick: () => {
            this.deleteAccessPoint()
          }
        }, 'Удалить'),
      ]),
    ]))
  }

  renderCopyConfirmPopup() {
    return m('.access-point__confirm-window.access-point__clone-point-window', {
      id: 'confirm-copy-modal',
      onclick: e => {
        const element = e.target
        if (e.target.classList.contains('access-point__clone-point-window')) element.style.display = 'none'
      }
    }, m('.access-point__confirm-window__block', [
      m('h2.access-point__confirm-window__block-action-name', 'Создание точки'),
      m('p.access-point__confirm-window__block-text', [
        m('text', 'Вы хотите создать новую точку на подобии '),
        m('b', `${this.point.name}`),
        m('text', '?'),
      ]),
      m('.access-point__confirm-window__block-buttons', [
        m('button', {
          class: 'button btn btn-outline-secondary btn-large',
          onclick: () => {
            this.hidePopup('confirm-copy-modal')
          }
        }, 'Отмена'),
        m('button', {
          class: 'button btn btn-outline-success btn-large',
          onclick: () => {
            this.copyAccessPoint().then(() => {
              this.hidePopup('confirm-copy-modal')
              m.route.set('/skd/access_points', { point: this.point.uuid })
            }).catch(() => {
              this.hidePopup('confirm-copy-modal')
              const element = document.getElementById('error_save_message')
              if (element) element.style.display = 'block'
            })
          }
        }, 'Создать'),
      ]),
    ]))
  }

  rendeSuccessCreationMessage() {
    return m('div', {
      class: 'alert alert-success alert-dismissible fade show mt-2',
      role: 'alert',
      id: 'success_save_message',
      style: 'display: none;'
    }, ['Точка прохода успешно сохранена', m('span', {
      class: 'button close',
      style: 'cursor: pointer;',
      onclick: () => {
        const element = document.getElementById('success_save_message')
        if (element) element.style.display = 'none'
      }
    }, m('i.fa.fa-times'))])
  }

  rendeErrorMessage(message, html_id) {
    return m('div', {
      class: 'alert alert-danger alert-dismissible fade show mt-2',
      role: 'alert',
      id: html_id,
      style: 'display: none;'
    }, [message, html_id === 'error_shema_messag' ? m('span', {
      class: 'button close',
      style: 'cursor: pointer;',
      onclick: () => {
        const element = document.getElementById(html_id)
        if (element) element.style.display = 'none'
      }
    }, m('i.fa.fa-times')) : null])
  }

  renderAdditionalParamsPopup() {
    return m('.access-point__ext-params-free', {
      id: 'additional-params-modal'
    }, m('.access-point__ext-params-free-body', [
      m('.access-point__ext-params-free-header', [
        m('h5', this.point.name),
        m('button', { class: 'button btn btn-outline-secondary fas fa-times', onclick: () => this.hidePopup('additional-params-modal') })
      ]),
      m('.access-point__ext-params-free-list', { id: 'additional-params-list' }),
    ]))
  }

  view() {
    // const render = new FormGenerator(this.scheme, this.point, this.sorted_devices_by_controller, this.terras)
    return m('access_point_page', [this.renderBackBtn(),
      this.renderDeleteWarningPopup(),
      this.renderCopyConfirmPopup(),
      this.rendeSuccessCreationMessage(),
      this.rendeErrorMessage('При сохранении точки возникли ошибки', 'error_save_message'),
      this.rendeErrorMessage('Использованный ранее алгоритм СКУД удален, обратитесь к администратору', 'error_shema_message'),
      this.render ? this.render.renderForm(this.point.mode) : null,
      this.renderAdditionalParamsPopup()
    ])
  }
}
