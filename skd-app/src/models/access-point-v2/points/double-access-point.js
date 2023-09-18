export default class DoubleAccessPointModel {
  static get type() { return 'double' }

  static get default_property_list() {
    return [
      'uuid', 'state', 'type', 'mode', 'name', 'privilege', 'controller',
      'lock', 'open_sensor', 'remote_button',
      'side_a_reader', 'side_a_terra', 'side_a_apb', 'side_a_identification_method',
      'side_b_reader', 'side_b_terra', 'side_b_apb', 'side_b_identification_method'
    ]
  }

  static get device_list() {
    return [
      'lock', 'open_sensor', 'remote_button',
      'side_a_reader',
      'side_b_reader',
    ]
  }
}
