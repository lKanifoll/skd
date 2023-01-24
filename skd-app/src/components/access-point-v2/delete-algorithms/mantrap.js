export default {
  default: {
    name: 'Стандартный',
    value: 'default',
    algorithm: {
      header: ['state', 'type', 'mode', 'name', 'privilege', 'controller'],
      side_a: ['side_a_terra', 'side_a_apb', 'side_a_reader', 'side_a_lock', 'side_a_open_sensor', 'side_a_remote_button', 'side_a_identification_method'],
      side_inner: ['side_inner_reader', 'side_inner_open_sensor', 'access_confirmed_relay', 'busy_indication_relay', 'side_inner_identification_method'],
      side_b: ['side_b_terra', 'side_b_apb', 'side_b_reader', 'side_b_lock', 'side_b_open_sensor', 'side_b_remote_button', 'side_b_identification_method'],
      side_b_card_box: ['card_box_type', 'side_b_card_box_reader', 'side_b_card_box_lock', 'side_b_card_box_sensor']
    },
    settings: {
      side_a: {
        name: 'Сторона А'
      },
      side_inner: {
        name: 'Внутри кабинки'
      },
      side_b: {
        name: 'Сторона Б'
      },
      side_b_card_box: {
        name: 'Картоприёмник'
      },
    }
  },
  '3_buttons': {
    name: '3 кнопки',
    value: '3_buttons',
    algorithm: {
      header: ['state', 'type', 'mode', 'name', 'privilege', 'controller'],
      side_a: ['side_a_terra', 'side_a_apb', 'side_a_reader', 'side_a_lock', 'side_a_open_sensor', 'side_a_remote_button', 'side_a_identification_method'],
      side_inner: ['side_inner_reader', 'side_inner_open_sensor', 'access_confirmed_relay', 'busy_indication_relay', 'inside_remote_button', 'side_inner_identification_method'],
      side_b: ['side_b_terra', 'side_b_apb', 'side_b_reader', 'side_b_lock', 'side_b_open_sensor', 'side_b_remote_button', 'side_b_identification_method'],
      side_b_card_box: ['card_box_type', 'side_b_card_box_reader', 'side_b_card_box_lock', 'side_b_card_box_sensor']
    },
    settings: {
      side_a: {
        name: 'Сторона А'
      },
      side_inner: {
        name: 'Внутри кабинки'
      },
      side_b: {
        name: 'Сторона Б'
      },
      side_b_card_box: {
        name: 'Картоприёмник'
      },
    }
  },
  legacy: {
    name: 'Устаревший',
    value: 'legacy',
    algorithm: {
      header: ['state', 'type', 'mode', 'name', 'privilege', 'controller'],
      side_a: ['side_a_terra', 'side_a_apb', 'side_a_reader', 'side_a_lock', 'side_a_open_sensor', 'side_a_remote_button', 'side_a_identification_method'],
      side_inner: ['side_inner_reader', 'side_inner_open_sensor', 'access_confirmed_relay', 'busy_indication_relay', 'side_inner_identification_method'],
      side_b: ['side_b_terra', 'side_b_apb', 'side_b_reader', 'side_b_lock', 'side_b_open_sensor', 'side_b_remote_button', 'side_b_identification_method'],
      side_b_card_box: ['card_box_type', 'side_b_card_box_reader', 'side_b_card_box_lock', 'side_b_card_box_sensor']
    },
    settings: {
      side_a: {
        name: 'Сторона А'
      },
      side_inner: {
        name: 'Внутри кабинки'
      },
      side_b: {
        name: 'Сторона Б'
      },
      side_b_card_box: {
        name: 'Картоприёмник'
      },
    }
  },
}
