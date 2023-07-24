import genUuid from 'uuid/v1'
import m from 'mithril'
import AuthService from '../../services/auth'
import Util from '../../utils/util'

import SingleAccessPointModel from './points/single-access-point'
import DoubleAccessPointModel from './points/double-access-point'
import LiftAccessPointModel from './points/lift-access-point'
import BarrierAccessPointModel from './points/barrier-access-point'
import MantrapAccessPointModel from './points/mantrap-access-point'
import TurnstileAccessPointModel from './points/turnstile-access-point'
import TurnstileWithCardBoxAccessPointModel from './points/turnstile-with-card-box-access-point'

import AccessPointConstructor from './access-point-constructor'
import AccessPointAlgorithms from './algorithms/algorithms'
import DEFAULT_VALUES from './default-values'
import EXT_PARAMS from './ext-params'

export default class AccessPointModel extends AccessPointConstructor {
  // TODO Failure вынести в отдельную модель
  static loadAllFailurePoints() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/access_points?failure_state=true',
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(data => {
          resolve(data)
        })
        .catch(err => reject(err))
    })
  }

  static loadApScheme(type) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `api/v1/access_points/schema/${type}`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(data => {
          resolve(data)
        })
        .catch(err => reject(err))
    })
  }

  /**
   * Получение списка всех точек прохода
   * @return {Promise} promise with array of access points or error
   */
  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/access_points',
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(data => resolve(data.map(point => new AccessPointModel(point))))
        // .then(data => resolve(data))
        .catch(err => reject(err))
    })
  }

  /**
   * Получение точки прохода по UUID
   * @param  {string} uuid
   * @return {Promise} promise with access point or error
   */
  static loadByUuid(uuid) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/access_points/${uuid}`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(data => resolve(data))
        .catch(err => reject(err))
    })
  }

  /**
   * Удаление точки прохода по UUID
   * @return {Promise} empty promise or error
   */
  static deleteByUuid(uuid) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: `/api/v1/access_points/${uuid}`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => resolve())
        .catch(err => reject(err))
    })
  }

  static get TYPES_NAMES() {
    return [
      { type: 'double', name: 'Двусторонняя', mode_list: [{ mode: 'default', name: 'По умолчанию' }] },
      { type: 'single', name: 'Односторонняя', mode_list: [{ mode: 'default', name: 'По умолчанию' }] },
      { type: 'turnstile', name: 'Турникет', mode_list: [{ mode: 'default', name: 'По умолчанию' }] },
      { type: 'turnstile_with_card_box', name: 'Турникет с картоприёмником', mode_list: [{ mode: 'default', name: 'По умолчанию' }] },
      { type: 'mantrap', name: 'Шлюз', mode_list: [{ mode: 'default', name: 'Стандартный' }, { mode: '3_buttons', name: '3 кнопки' }, { mode: 'legacy', name: 'Устаревший' }] },
      { type: 'barrier', name: 'Шлагбаум', mode_list: [{ mode: 'default', name: 'По умолчанию' }] },
      { type: 'lift', name: 'Лифт', mode_list: [{ mode: 'default', name: 'По умолчанию' }] }
    ]
  }

  /**
   * Конструктор для созданий новой точки прохода (обязательно наличие любого из типа точек прохода)
   */
  constructor(point) {
    super()
    this.point = point || {
      uuid: genUuid(),
      type: 'single',
      name: `Новая точка прохода: ${genUuid()}`,
      privilege: 1,
      state: 'NORMAL'
    }

    this.building = ''
    this.floor = ''

    // Временное решение поддержки старых точек прохода без модульности, когда не указывалось свойство mode при их создании
    if (!this.point.mode) this.point.mode = 'default'
  }

  get uuid() { return this.point.uuid }

  get mode() { return this.point.mode }

  get type() { return this.point.type }

  get privilege() { return this.point.privilege }

  get name() { return this.point.name }

  get state() { return this.point.state }

  set state(value) { this.point.state = value }

  get table_class() {
    switch (this.point.state) {
      case 'BLOCKED':
      case 'BLOCKED_SIDE_A':
      case 'BLOCKED_SIDE_B': return 'table-danger'
      case 'GUARDED': return 'table-primary'
      case 'UNBLOCKED': return 'table-success'
      default: return ''
    }
  }

  get tags() {
    const result = []
    const terra_type_list = ['terra', 'side_a_terra', 'side_b_terra']
    for (let i = 0; i < terra_type_list.length; ++i) {
      if (this.point[terra_type_list[i]]) result.push(this.point[terra_type_list[i]])
    }
    return result
  }

  /**
   * Модели точек прохода
   * @return {Object}
   */
  get point_models() {
    return {
      single: SingleAccessPointModel,
      double: DoubleAccessPointModel,
      lift: LiftAccessPointModel,
      barrier: BarrierAccessPointModel,
      mantrap: MantrapAccessPointModel,
      turnstile: TurnstileAccessPointModel,
      turnstile_with_card_box: TurnstileWithCardBoxAccessPointModel,
    }
  }

  /**
   * Типы точек прохода
   * @return {Object}
   */
  get types() {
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

  /**
   * Состояния точек прохода
   * @return {Object}
   */
  get states() {
    return this.point_models[this.point.type].states || {
      NORMAL: 'Дежурный',
      BLOCKED: 'Заблокирована',
      BLOCKED_SIDE_A: 'Заблокирована со стороны A',
      BLOCKED_SIDE_B: 'Заблокирована со стороны B',
      UNBLOCKED: 'Разблокирована',
      GUARDED: 'На охране'
    }
  }

  /**
   * Типы идентификации
   * @return {Object}
   */
  get identification_methods() {
    return this.point_models[this.point.type].identification_methods || {
      card: 'по идентификатору',
      card_and_pin: 'по идентификатору и пин коду',
      card_or_pin: 'по идентификатору или пин коду',
      bio: 'по биометрии',
      multi_factor: 'многофакторная авторизация'
    }
  }

  /**
   * Типы картоприемников
   * @return {Object}
   */
  get card_box_types() {
    return this.point_models[this.point.type].card_box_types || {
      taking: 'с забором карты',
      returning: 'с возвратом карты'
    }
  }

  /**
   * Список всех возможных устройств на точках прохода
   */
  get device_list() {
    return this.point_models[this.point.type].device_list || [
      'reader', 'lock', 'open_sensor', 'button', 'remote_button',
      'side_a_reader', 'side_a_lock', 'side_a_sensor', 'side_a_open_sensor', 'side_a_remote_button',
      'side_b_reader', 'side_b_lock', 'side_b_sensor', 'side_b_open_sensor', 'side_b_remote_button',
      'side_b_card_box_reader', 'side_b_card_box_lock', 'side_b_card_box_sensor',
      'side_inner_reader', 'side_inner_open_sensor', 'deny_remote_button',
      'inside_remote_button',
      'up_lock', 'down_lock'
    ]
  }

  /**
   * Все алгоритмы
   * @return {Object}
   */
  get pointsAlgorithms() { return AccessPointAlgorithms }

  /**
   * Алгоритмы для точки прохода
   * @return {Object}
   */
  get algorithms() {
    const algorithms = {}
    for (const key in this.pointsAlgorithms[this.type]) {
      algorithms[this.pointsAlgorithms[this.type][key].value] = this.pointsAlgorithms[this.type][key].name
    }
    return algorithms
  }

  /**
   * Значения свойств точек прохода по умолчанию
   * @return {Object}
   */
  get default_values() { return DEFAULT_VALUES }

  /**
   * Дополнительныех параметров точек прохода
   * @return {Object}
   */
  get ext_params() { return EXT_PARAMS }

  /**
   * Создание новой точки прохода
   * @return {Promise} empty promise or error
   */
  create() {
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

  /**
   * Сохранение точки прохода
   * @return {Promise} empty promise or error
   */
  save() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'PUT',
        url: `/api/v1/access_points/${this.point.type}/${this.point.uuid}`,
        data: this.point,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => resolve())
        .catch(err => reject(err))
    })
  }

  /**
   * Удаление точки прохода
   * @return {Promise} empty promise or error
   */
  delete() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: `/api/v1/access_points/${this.point.uuid}`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => resolve())
        .catch(err => reject(err))
    })
  }
}
