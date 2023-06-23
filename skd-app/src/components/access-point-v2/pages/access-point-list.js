import m from 'mithril'
import genUuid from 'uuid/v1'
import AuthService from '../../../services/auth'
import Util from '../../../utils/util'

import defaultValues from '../../../models/access-point-v2/default-values'
import sse from '../../../services/sse-listener'

export default class AccessPointPage {
  constructor() {
    this.sseAlertsJurnal = {}
    this.points_state = {}
  }

  oninit() {
    this.loadAllAP()
    const newuuid = genUuid()
    this.newAccessPoint = {
      name: `Новая точка прохода ${newuuid}`,
      state: 'NORMAL',
      type: 'single',
      privilege: 1,
      uuid: newuuid
    }
  }

  oncreate() {
    this.sseSubscribe()
  }

  onremove() {
    this.sseUnsubscribe()
  }

  async loadAllAP() {
    m.request({
      method: 'GET',
      url: '/api/v1/access_points',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    }).then(data => {
      this.apList = data
      m.redraw()
    })
  }

  async createNewAccessPoint() {
    const requiredParams = this.getRequiredProps()[this.newAccessPoint.type]
    requiredParams.forEach(item => {
      this.newAccessPoint[item] = defaultValues[item]
    })
    m.request({
      method: 'POST',
      url: `/api/v1/access_points/${this.newAccessPoint.type}`,
      data: this.newAccessPoint,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    }).then(() => {
      m.route.set('/skd/access_points', { point: this.newAccessPoint.uuid })
    })
  }

  generateAccessPointsTable() {
    return m('div', { class: 'access-points-table', style: 'display:flex;' },
      m('table.table.table-bordered.shadow', [
        m('thead', [
          m('tr', [
            m('th', '#'),
            m('th', 'Имя'),
            m('th', 'Тип'),
            m('th', 'Уровень привилегий'),
            m('th', 'Здание'),
            m('th', 'Этаж'),
            m('th', 'Территория А'),
            m('th', 'ЗК'),
            m('th', 'Территория В')
          ])
        ]),
        // eslint-disable-next-line no-nested-ternary
        m('tbody', { style: 'cursor: pointer' }, this.filtredApList ? this.filtredApList.map((point, index) => this.generateAccessPointRow(point, index)) : this.apList ? this.apList.map((point, index) => this.generateAccessPointRow(point, index)) : null)
      ]))
  }

  setPointColorInTable(state) {
    const states = {
      NORMAL: '',
      BLOCKED: 'table-danger',
      BLOCKED_SIDE_A: 'table-danger',
      BLOCKED_SIDE_B: 'table-danger',
      GUARDED: 'table-primary',
      UNBLOCKED: 'table-success',
      UNBLOCKED_SIDE_A: 'table-success',
      UNBLOCKED_SIDE_B: 'table-success',
    }
    return states[state] || ''
  }

  getTypes() {
    return {
      single: 'Односторонняя',
      double: 'Двусторонняя',
      turnstile: 'Турникет',
      turnstile_with_card_box: 'Турникет с картоприёмником',
      mantrap: 'Шлюз',
      barrier: 'Шлагбаум',
      lift: 'Лифт'
    }
  }

  getRequiredProps() {
    return {
      single: ['remote_button',
        'reader',
        'button',
        'terra',
        'lock',
        'open_sensor',
        'identification_method'],
      double: ['remote_button',
        'side_a_reader',
        'side_b_reader',
        'side_a_terra',
        'side_b_terra',
        'side_a_apb',
        'side_b_apb',
        'open_sensor',
        'lock',
        'side_a_identification_method',
        'side_b_identification_method'],
      turnstile: ['side_a_reader',
        'side_b_reader',
        'side_a_terra',
        'side_b_terra',
        'side_a_apb',
        'side_b_apb',
        'side_a_lock',
        'side_b_lock',
        'side_a_open_sensor',
        'side_b_open_sensor',
        'side_a_remote_button',
        'side_b_remote_button',
        'side_a_identification_method',
        'side_b_identification_method'],
      turnstile_with_card_box: ['side_a_reader',
        'side_b_reader',
        'side_b_card_box_reader',
        'side_b_card_box_lock',
        'side_b_card_box_sensor',
        'card_box_type',
        'side_a_terra',
        'side_b_terra',
        'side_a_apb',
        'side_b_apb',
        'side_a_lock',
        'side_b_lock',
        'side_a_open_sensor',
        'side_b_open_sensor',
        'side_a_remote_button',
        'side_b_remote_button',
        'side_a_identification_method',
        'side_b_identification_method'],
      mantrap: ['side_a_reader',
        'side_inner_reader',
        'access_confirmed_relay',
        'side_b_reader',
        'side_b_card_box_reader',
        'side_b_card_box_lock',
        'side_b_card_box_sensor',
        'card_box_type',
        'side_a_terra',
        'side_b_terra',
        'side_a_apb',
        'side_b_apb',
        'side_a_lock',
        'side_b_lock',
        'side_a_open_sensor',
        'side_b_open_sensor',
        'side_a_remote_button',
        'side_b_remote_button',
        'side_a_identification_method',
        'side_inner_identification_method',
        'side_b_identification_method'],
      barrier: ['side_a_reader',
        'side_b_reader',
        'side_a_terra',
        'side_b_terra',
        'side_a_apb',
        'side_b_apb',
        'up_lock',
        'down_lock',
        'side_a_sensor',
        'side_b_sensor',
        'open_sensor',
        'remote_button',
        'inside_remote_button',
        'deny_remote_button'],
      lift: ['reader',
        'side_inner_open_sensor',
        'access_confirmed_relay',
        'terra',
        'identification_method', 'floors']
    }
  }

  getStates(type) {
    let states = ''
    switch (type) {
      case 'lift':
        states = {
          NORMAL: 'Дежурный',
          BLOCKED_SIDE_A: 'Считыватель заблокирован',
          UNBLOCKED: 'Разблокирована',
          GUARDED: 'На охране',
        }
        break
      case 'single':
        states = {
          NORMAL: 'Дежурный',
          BLOCKED: 'Заблокирована',
          BLOCKED_SIDE_A: 'Считыватель заблокирован',
          BLOCKED_SIDE_B: 'Кнопка заблокирована',
          UNBLOCKED: 'Разблокирована',
          GUARDED: 'На охране'
        }
        break
      case 'turnstile':
      case 'turnstile_with_card_box':
        states = {
          NORMAL: 'Дежурный',
          BLOCKED: 'Заблокирована',
          BLOCKED_SIDE_A: 'Заблокирована со стороны А',
          BLOCKED_SIDE_B: 'Заблокирована со стороны B',
          UNBLOCKED: 'Разблокирована',
          UNBLOCKED_SIDE_A: 'Разблокирована со стороны А',
          UNBLOCKED_SIDE_B: 'Разблокирована со стороны В',
          GUARDED: 'На охране'
        }
        break
      default:
        states = {
          NORMAL: 'Дежурный',
          BLOCKED: 'Заблокирована',
          BLOCKED_SIDE_A: 'Заблокирована со стороны А',
          BLOCKED_SIDE_B: 'Заблокирована со стороны B',
          UNBLOCKED: 'Разблокирована',
          GUARDED: 'На охране'
        }
    }
    return states
  }

  getPointValuesForTable(point) {
    const name = point.name
    const type = this.getTypes()[point.type]
    const privilege = point.privilege
    const terra = ((point.terra || point.side_a_terra) || '').split(':')
    const building = terra[2] || ''
    const floor = terra[1] || ''
    const zone = point.terra ? point.terra.split(':')[0] : ''
    const terra_a = point.side_a_terra ? point.side_a_terra.split(':')[0] : ''
    const terra_b = point.side_b_terra ? point.side_b_terra.split(':')[0] : ''
    // eslint-disable-next-line no-nested-ternary
    const zk = (point.side_a_apb && point.side_b_apb) ? '<->' : point.side_a_apb ? '->' : point.side_b_apb ? '<-' : ''

    return {
      uuid: point.uuid,
      state: point.state,
      name,
      type,
      privilege,
      building,
      floor,
      zone,
      terra_a,
      zk,
      terra_b
    }
  }

  generateHeader() {
    return m('div.access-points__headers', { style: 'margin-bottom:20px;' }, [this.generateSearchInput(), this.generateBtnNewPoint()])
  }

  generateSearchInput() {
    return m('input', {
      class: 'access-point__field-input',
      style: 'border-radius: 4px',
      oninput: m.withAttr('value', value => {
        this.searchAccessPointByName(value)
      }),
      placeholder: 'Поиск по имени точки прохода'
    })
  }

  searchAccessPointByName(value) {
    const filtredApList = this.apList.filter((item) => item.name.toLowerCase().includes(value.toLowerCase()))
    this.filtredApList = filtredApList
    this.generateAccessPointsTable()
  }

  generateBtnNewPoint() {
    return m('button', {
      class: 'button btn btn-outline-success',
      title: 'Добавить точку прохода',
      onclick: () => {
        const element = document.querySelector('.access-points-new-point')
        if (element) element.style.display = 'flex'
      }
    }, m('i.fas.fa-plus'))
  }

  generateCreateNewApModal() {
    if (this.newAccessPoint) {
      const typesOption = []
      for (const key in this.getTypes()) {
        typesOption.push(m('option', { value: key, selected: key === this.newAccessPoint.type }, this.getTypes()[key]))
      }
      const statesOption = []
      for (const key in this.getStates(this.newAccessPoint.type)) {
        statesOption.push(m('option', { value: key, selected: key === this.newAccessPoint.state }, this.getStates(this.newAccessPoint.type)[key]))
      }
      return m('.access-points-new-point',
        m('.access-points-new-point__block', [
          m('.access-point__header.access-point__header--row', [
            m('h5.access-point__header-name', 'Новая точка прохода'), m('button.button.btn.btn-outline-dark', {
              onclick: (() => {
                const element = document.querySelector('.access-points-new-point')
                if (element) element.style.display = 'none'
              })
            }, m('i.fas fa-times'))
          ]),
          m('.access-points-new-point__content', [
            m('.access-point__field', [
              m('.access-point__field-name', 'Имя'),
              m('input.access-point__field-input', {
                value: this.newAccessPoint.name,
                oninput: m.withAttr('value', value => {
                  this.newAccessPoint.name = value
                })
              })
            ]),
            m('.access-point__field', [
              m('.access-point__field-name', 'Тип'),
              m('select.access-point__field-select', {
                onchange: m.withAttr('value', value => {
                  this.newAccessPoint.type = value
                })
              }, typesOption)
            ]),
            m('.access-point__field', [
              m('.access-point__field-name', 'Режим работы'),
              m('select.access-point__field-select', {
                onchange: m.withAttr('value', value => {
                  this.newAccessPoint.state = value
                })
              }, statesOption)
            ]),
            m('.access-point__field', [
              m('.access-point__field-name', 'Уровень привилегий'),
              m('input.access-point__field-input', {
                type: 'number',
                value: this.newAccessPoint.privilege,
                oninput: m.withAttr('value', value => {
                  this.newAccessPoint.privilege = Number(value)
                }),
                min: 1
              })
            ]),
            m('button.button.btn.btn-outline-success.btn-large.width-100.mt-1', { onclick: (() => { this.createNewAccessPoint() }) }, 'Создать')
          ])
        ]))
    } return null
  }

  setAlertState(access_point_uuid) {
    this.points_state[access_point_uuid] = true
    const element = document.querySelector(`[data-access-point-uuid-icon="${access_point_uuid}"]`)
    if (element) element.classList.add('access-point-list__add-warning')
  }

  removeAlertState(access_point_uuid) {
    this.points_state[access_point_uuid] = false
    const element = document.querySelector(`[data-access-point-uuid-icon="${access_point_uuid}"]`)
    if (element) element.classList.remove('access-point-list__add-warning')
  }

  sseAlertsHandler(event) {
    event = JSON.parse(event)
    if (this.sseAlertsJurnal[event.uuid]) return
    this.addToJurnalAlertEvent(event.uuid) // Что бы избежать срабатывания одного события дважды
    if (event.type === 'ALERT') this.setAlertState(event.access_point_uuid)
    if (event.type === 'INFO') this.removeAlertState(event.access_point_uuid)
  }

  checkAccessPointsByAlertState() {
    this.points_.forEach(access_point => {
      access_point = access_point?.data_
      if (access_point?.alert_state) this.setAlertState(access_point.uuid)
    })
  }

  sseSubscribe() {
    sse.subscribe('alerts', this.sseAlertsHandler.bind(this))
  }

  sseUnsubscribe() {
    sse.unsubscribe('alerts', this.sseAlertsHandler.bind(this))
  }

  addToJurnalAlertEvent(uuid) {
    this.sseAlertsJurnal[uuid] = true
  }

  generateAccessPointRow(point, index) {
    point = this.getPointValuesForTable(point)
    return m('tr', {
      class: this.setPointColorInTable(point.state),
      id: point.uuid,
      onclick: () => {
        sessionStorage.setItem('positionInAPList', window.scrollY)
        m.route.set('/skd/access_points', { point: point.uuid })
      }
    }, [
      m('th', index + 1),
      m('td.access-point-list__point-name', {
        class: this.points_state[point.uuid] ? 'access-point-list__add-warning' : '',
        'data-access-point-uuid-icon': point.uuid,
      }, [m('i.access-point-list__fa-exclamation-triangle.fas.fa-exclamation-triangle.text-danger'), point.name]),
      m('td', point.type),
      m('td', point.privilege),
      m('td', point.building),
      m('td', point.floor),
      point.zone ? m('td', { colspan: 3, style: { 'text-align': 'center' } }, point.zone)
        : [m('td', { style: 'min-width: 135px;' }, point.terra_a),
          m('td', { style: 'min-width: 55px;' }, point.zk),
          m('td', { style: 'min-width: 135px;' }, point.terra_b)],
    ])
  }

  view() {
    return m('access_points', [this.generateHeader(), this.generateCreateNewApModal(), this.generateAccessPointsTable(this.apList)])
  }
}
