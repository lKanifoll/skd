import genUuid from 'uuid/v1'

export default class AbstractAccessPointModel {
  get defaultValues() {
    return {
      uuid: genUuid(),
      privilege: 1,
      state: 'NORMAL',
      mode: 'default',
      reader: '',
      button: '',
      lock: '',
      open_sensor: '',
      terra: '',
      remote_button: '',
      identification_method: 'card',

      side_a_reader: '',
      side_a_terra: '',
      side_a_apb: false,
      side_a_identification_method: 'card',
      side_a_lock: '',
      side_a_open_sensor: '',
      side_a_remote_button: '',

      side_b_reader: '',
      side_b_terra: '',
      side_b_apb: false,
      side_b_identification_method: 'card',
      side_b_lock: '',
      side_b_open_sensor: '',
      side_b_remote_button: '',

      side_b_card_box_reader: '',
      side_b_card_box_lock: '',
      side_b_card_box_sensor: '',
      card_box_type: 'taking',

      access_confirmed_relay: '',
      busy_indication_relay: '',

      side_inner_reader: '',
      side_inner_open_sensor: '',
      side_inner_identification_method: 'card',

    }
  }
}
