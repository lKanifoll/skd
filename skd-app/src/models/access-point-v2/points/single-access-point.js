export default class SingleAccessPointModel {
  static get type() { return 'single' }

  static get default_property_list() {
    return [
      'uuid', 'state', 'type', 'mode', 'name', 'privilege', 'controller',
      'reader', 'button', 'lock', 'open_sensor', 'remote_button',
      'terra', 'identification_method'
    ]
  }

  static get device_list() { return ['reader', 'button', 'lock', 'open_sensor', 'remote_button'] }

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
