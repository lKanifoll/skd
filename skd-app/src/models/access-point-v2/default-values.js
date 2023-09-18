import genUuid from 'uuid/v1'

export default {
  uuid: genUuid(),
  privilege: 1,
  state: 'NORMAL',
  mode: 'default',
  identification_method: 'card',
  terra: '',
  controller: '',
  floors: {},

  reader: '',
  button: '',
  lock: '',
  open_sensor: '',
  up_lock: '',
  down_lock: '',
  remote_button: '',

  side_a_reader: '',
  side_a_terra: '',
  side_a_apb: false,
  side_a_identification_method: 'card',
  side_a_lock: '',
  side_a_open_sensor: '',
  side_a_remote_button: '',
  side_a_sensor: '',

  side_b_reader: '',
  side_b_terra: '',
  side_b_apb: false,
  side_b_identification_method: 'card',
  side_b_lock: '',
  side_b_open_sensor: '',
  side_b_remote_button: '',
  side_b_sensor: '',

  side_b_card_box_reader: '',
  side_b_card_box_lock: '',
  side_b_card_box_sensor: '',
  card_box_type: 'taking',

  access_confirmed_relay: '',
  busy_indication_relay: '',

  deny_remote_button: '',
  inside_remote_button: '',

  side_inner_reader: '',
  side_inner_open_sensor: '',
  side_inner_identification_method: 'card',
}
