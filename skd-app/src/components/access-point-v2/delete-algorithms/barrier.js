export default {
  default: {
    name: 'Стандартный',
    value: 'default',
    algorithm: {
      header: ['state', 'mode', 'type', 'name', 'privilege', 'controller', 'remote_button', 'inside_remote_button', 'deny_remote_button', 'up_lock', 'down_lock', 'open_sensor'],
      side_a: ['side_a_terra', 'side_a_reader', 'side_a_lpr', 'side_a_apb', 'side_a_identification_method'],
      side_b: ['side_b_terra', 'side_b_reader', 'side_b_lpr', 'side_b_apb', 'side_b_identification_method'],
    },
    settings: {
      side_a: {
        name: 'Сторона А'
      },
      side_b: {
        name: 'Сторона B'
      }
    }
  }
}
