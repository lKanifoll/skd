export default class TurnstileWithCardBoxAccessPointModel {
  static get type() { return 'turnstile_with_card_box' }

  static get default_property_list() {
    return [
      'uuid', 'state', 'type', 'mode', 'name', 'privilege', 'controller',
      'inside_remote_button',
      'side_a_reader', 'side_a_terra', 'side_a_apb', 'side_a_identification_method', 'side_a_lock', 'side_a_open_sensor', 'side_a_remote_button',
      'side_b_reader', 'side_b_terra', 'side_b_apb', 'side_b_identification_method', 'side_b_lock', 'side_b_open_sensor', 'side_b_remote_button',
      'side_b_card_box_reader', 'side_b_card_box_lock', 'side_b_card_box_sensor', 'card_box_type'
    ]
  }

  static get device_list() {
    return [
      'inside_remote_button',
      'side_a_reader', 'side_a_lock', 'side_a_open_sensor', 'side_a_remote_button',
      'side_b_reader', 'side_b_lock', 'side_b_open_sensor', 'side_b_remote_button',
      'side_b_card_box_reader', 'side_b_card_box_lock', 'side_b_card_box_sensor'
    ]
  }
}
