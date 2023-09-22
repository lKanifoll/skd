export default class LiftAccessPointModel {
  static get type() { return 'lift' }

  static get default_property_list() {
    return [
      'uuid', 'state', 'type', 'mode', 'name', 'privilege', 'controller',
      'reader', 'side_inner_open_sensor', 'access_confirmed_relay',
      'terra', 'identification_method',
      'floors'
    ]
  }

  static get device_list() { return ['reader', 'side_inner_open_sensor', 'access_confirmed_relay'] }

  static get states() {
    return {
      NORMAL: 'Дежурный',
      BLOCKED: 'Заблокирована',
      BLOCKED_SIDE_A: 'Считыватель заблокирован',
      BLOCKED_SIDE_B: 'Кнопка заблокирована',
      UNBLOCKED: 'Разблокирована',
      GUARDED: 'На охране'
    }
  }
}
