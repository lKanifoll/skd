export default {
  default: {
    name: 'Стандартный',
    value: 'default',
    algorithm: {
      header: ['state', 'type', 'mode', 'name', 'privilege', 'controller', 'lock', 'open_sensor', 'remote_button'],
      side_a: ['side_a_terra', 'side_a_reader', 'side_a_apb', 'side_a_identification_method'],
      side_b: ['side_b_terra', 'side_b_reader', 'side_b_apb', 'side_b_identification_method'],
    },
    settings: {
      side_a: {
        name: 'Сторона А'
      },
      side_b: {
        name: 'Сторона Б'
      }
    }
  }
}
