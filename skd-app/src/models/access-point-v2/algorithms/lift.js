export default {
  default: {
    name: 'Стандартный',
    value: 'default',
    algorithm: {
      header: ['state', 'type', 'mode', 'name', 'privilege', 'terra', 'identification_method', 'controller'],
      side: ['reader'],
      floors: ['lift_floors']
    },
    settings: {
      side: {
        name: 'Устройства'
      }
    }
  }
}
