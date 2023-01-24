export default {
  default: {
    name: 'Стандартный',
    value: 'default',
    algorithm: {
      header: ['state', 'type', 'mode', 'name', 'privilege', 'terra', 'identification_method', 'controller'],
      side: ['reader', 'button', 'lock', 'open_sensor', 'remote_button'],
    },
    settings: {
      side: {
        name: 'Устройства'
      }
    }
  }
}
