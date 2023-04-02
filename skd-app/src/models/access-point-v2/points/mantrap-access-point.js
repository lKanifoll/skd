export default class MantrapAccessPointModel {
  static get type() { return 'mantrap' }

  static get default_property_list() {
    return [
      'uuid', 'state', 'type', 'mode', 'name', 'privilege', 'controller',
      'side_a_reader', 'side_a_terra', 'side_a_apb', 'side_a_identification_method', 'side_a_lock', 'side_a_open_sensor', 'side_a_remote_button',
      'side_b_reader', 'side_b_terra', 'side_b_apb', 'side_b_identification_method', 'side_b_lock', 'side_b_open_sensor', 'side_b_remote_button',
      'side_b_card_box_reader', 'side_b_card_box_lock', 'side_b_card_box_sensor', 'card_box_type',
      'side_inner_reader', 'side_inner_open_sensor', 'side_inner_identification_method',
      'busy_indication_relay', 'access_confirmed_relay'
    ]
  }

  static get device_list() {
    return [
      'side_a_reader', 'side_a_lock', 'side_a_open_sensor', 'side_a_remote_button',
      'side_inner_reader', 'side_inner_open_sensor', 'access_confirmed_relay', 'busy_indication_relay', 'inside_remote_button',
      'side_b_reader', 'side_b_lock', 'side_b_open_sensor', 'side_b_remote_button',
      'side_b_card_box_reader', 'side_b_card_box_lock', 'side_b_card_box_sensor'
    ]
  }
}
