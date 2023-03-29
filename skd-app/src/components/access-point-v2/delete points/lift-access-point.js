import genUuid from 'uuid/v1'
import m from 'mithril'
import AccessPoint from '../access-point'

export default class LiftAccessPoint extends AccessPoint {
  get type() { return 'lift' }

  // get states() { return this.point_models[this.point.type].states }

  // get states() {
  //   return {
  //     NORMAL: 'Дежурный',
  //     BLOCKED: 'Заблокирована',
  //     BLOCKED_SIDE_A: 'Считыватель заблокирован',
  //     BLOCKED_SIDE_B: 'Кнопка заблокирована',
  //     UNBLOCKED: 'Разблокирована',
  //     GUARDED: 'На охране'
  //   }
  // }

  // get point_devices() { return ['reader', 'side_inner_open_sensor', 'access_confirmed_relay'] }

  addFloor() {
    const uuid = genUuid()
    if (!this.point.floors) this.point.floors = {}

    this.point.floors[uuid] = {
      access_point_uuid: this.point.uuid,
      uuid,
      name: '',
      zona: '',
      floor: '',
      button: '', // device
      busy_indication_relay: '', // device
      privilege: 1,
      control: false
    }
  }

  clearFloorDevices(floor_uuid) {
    const device_list = ['button', 'busy_indication_relay']
    console.log('point.floors', this.point.floors)
    const floor = this.point.floors[floor_uuid]
    device_list.forEach(device => {
      if (floor[device]) {
        const device_redis_value = floor[device]
        const dev = this.getDeviceInController(this.point.controller, device_redis_value)
        this.clearDevice(dev)
        floor[device] = '' // удаляем устройство из этажа
      }
    })
  }

  clearAllFloorsDevices() {
    // const devicesList = ['button', 'busy_indication_relay'] // список устройств на этаже (можно заменить на this.device_list, но следить, чтобы в этажах не было уникального названия устройства или добавить его в this.device_list)
    for (const floor_uuid in this.point.floors) {
      this.clearFloorDevices(floor_uuid)
    }
  }

  deleteFloor(event) {
    const element = event.target.closest('.access-point__floor')
    const floor_uuid = element.getAttribute('data-floor')
    this.clearFloorDevices(floor_uuid)
    delete this.point.floors[floor_uuid]
  }

  // getTextForFloorHeader() {
  //   const floor_uuid_list = Object.keys(this.point.floors)
  //   // 1 этаж
  //   // 2-4 этажа
  //   // 5-20 этажей
  // }

  // getSortedFloorUuidList() {
  //   const floor_uuid_list = Object.keys(this.point.floors)
  //   const floor_list = []
  //
  //   floor_uuid_list.forEach(uuid => { floor_list.push(this.point.floors[uuid]) })
  //   floor_list.sort((a, b) => a.floor - b.floor)
  //
  //   const sorted_floor_uuid_list = floor_list.map(floor => floor.uuid)
  //   return sorted_floor_uuid_list
  // }

  // sortFloors() {
  //   const floor_uuid_list = Object.keys(this.point.floors)
  //   const floor_list = []
  //   const result = {}
  //
  //   floor_uuid_list.forEach(uuid => { floor_list.push(this.point.floors[uuid]) })
  //   floor_list.sort((a, b) => a.floor - b.floor)
  //
  //   floor_list.forEach(floor => {
  //     result[floor.uuid] = floor
  //   })
  //
  //   return result
  // }

  view() {
    return m('div', { class: 'access-point', id: `access-point:${this.point.uuid}` }, [
      this.html({ html: 'html_header' }),
      m('.access-point__body', [
        this.htmlRenderPointByAlgorithm(this.pointsAlgorithms[this.point.type][this.point.mode])
      ])
    ])
  }
}
