export default class BarrierAccessPointModel {
  static get type() { return 'barrier' }

  static get default_property_list() {
    return [
      'uuid', 'state', 'type', 'mode', 'name', 'privilege', 'controller',
      'up_lock', 'down_lock', 'open_sensor', 'remote_button',
      'side_a_reader', 'side_a_terra', 'side_a_apb', 'side_a_identification_method', 'side_a_sensor',
      'side_b_reader', 'side_b_terra', 'side_b_apb', 'side_b_identification_method', 'side_b_sensor',
      'inside_remote_button', 'deny_remote_button'
    ]
  }

  static get device_list() {
    return [
      'up_lock', 'down_lock', 'open_sensor', 'remote_button',
      'side_a_reader',
      'side_b_reader',
      'inside_remote_button', 'deny_remote_button'
    ]
  }

  static get identification_methods() {
    return {
      card: 'по карте',
      card_and_pin: 'по карте и пин коду',
      card_or_pin: 'по карте или пин коду',
      lpr: 'по номеру',
      lpr_and_card: 'по номеру и карте',
      lpr_or_card: 'по номеру или карте',
      bio: 'по биометрии',
      multi_factor: 'многофакторная авторизация'
    }
  }
}
