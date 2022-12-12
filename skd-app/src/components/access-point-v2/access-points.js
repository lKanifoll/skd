/**
 * Access points factory module
 * @module models/access-point/access-points-factory
 * @see AccessPointsFactory
 * @see AbstractAccessPointModel
 * @see SingleAccessPointModel
 * @see DoubleAccessPointModel
 * @see TurnstileAccessPointModel
 * @see TurnstileWithCardBoxAccessPointModel
 * @see BarrierAccessPointModel
 */

import m from 'mithril'
import Util from '../../utils/util'
import AuthService from '../../services/auth'
import DeviceModel from '../../models/device'

/**
 * Access points
 */
import SingleAccessPoint from './points/single-access-point'
import DoubleAccessPoint from './points/double-access-point'
import TurnstileAccessPoint from './points/turnstile-access-point'
import TurnstileWithCardBoxAccessPoint from './points/turnstile-with-card-box-access-point'
import MantrapAccessPoint from './points/mantrap-access-point'
import BarrierAccessPoint from './points/barrier-access-point'
import LiftAccessPoint from './points/lift-access-point'
import LicensePlateRecognitionModel from '../../models/license-plate-recognition'
/**
 * AccessPointsFactory implements access points factory
 * @alias AccessPointsFactory
 */
class AccessPoints {
  // static points(type) {
  //   const points = {
  //     single: SingleAccessPoint,
  //     double: DoubleAccessPoint,
  //     turnstile: TurnstileAccessPoint,
  //     turnstile_with_card_box: TurnstileWithCardBoxAccessPoint,
  //     mantrap: MantrapAccessPoint,
  //     barrier: BarrierAccessPoint,
  //     lift: LiftAccessPoint,
  //   }
  //   return points[type]
  // }

  static get points() {
    return {
      single: SingleAccessPoint,
      double: DoubleAccessPoint,
      turnstile: TurnstileAccessPoint,
      turnstile_with_card_box: TurnstileWithCardBoxAccessPoint,
      mantrap: MantrapAccessPoint,
      barrier: BarrierAccessPoint,
      lift: LiftAccessPoint,
    }
  }

  /**
     * Get all access points
     * @return {Promise<AbstractAccessPointModel[]>} promise with array of access points or error
     */
  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/access_points',
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(data => resolve(data))
        .catch(err => reject(err))
    })
  }

  /**
     * Get access point by UUID
     * @param  {string} uuid
     * @return {Promise<AbstractAccessPointModel>}      promise with access point model or error
     */
  static loadById(uuid) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/access_points/${uuid}`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(data => resolve(data))
        .catch(err => reject(err))
    })
  }

  static async getAccessPoints() {
    const points = await AccessPoints.loadAll()
    // pointsData -> получаем общие данные со всех точек для списков выбора значений(controllers, terra, devices)
    const pointsData = await AccessPoints.getPointsData(points)
    return points.map(point => AccessPoints.createAccessPoint(point, pointsData))
  }

  static createAccessPoint(point, pointsData) {
    // const AccessPoint = AccessPoints.points(point.type)
    const AccessPoint = AccessPoints.points[point.type]
    return new AccessPoint(point, pointsData)
  }

  static async getPointsData(points) {
    console.log('points', points)
    const controllers = await AccessPoints.getClusterControllers()
    // console.log('devices in getClusterControllers', controllers)

    // lpr - устройство распознования номеров для (шлакбаум-barrier)
    const lpr = await AccessPoints.getLicensePlateRecognitionDevices()
    const sorted_lpr_by_uuid = AccessPoints.sortLPR(lpr)
    // console.log('devices in lpr', lpr)
    // console.log('devices in sorted_lpr', sorted_lpr_by_uuid)

    const devices = await AccessPoints.getDevices()
    const sorted_devices_by_controller = AccessPoints.sortDevicesByConstroller(devices, controllers)
    // console.log('devices in getAccessPoints', devices)

    return {
      controllers,
      devices,
      sorted_devices_by_controller,
      lpr,
      sorted_lpr_by_uuid,
      points: AccessPoints.getPointsDataForFilter(points),
      // поместить ...AccessPoints.getTerraValues(points) в объект terra
      ...AccessPoints.getTerraValues(points)
    }
  }

  static getPointsDataForFilter(points) {
    const uuid = {}
    const name = {}
    points.forEach(point => {
      uuid[point.uuid] = point
      name[point.name] = true
    })

    return {
      uuid,
      name
    }
  }

  static sortLPR(lpr) {
    const result = {}
    lpr.forEach(device => {
      result[device.data_.uuid] = device.data_
    })
    return result
  }

  static sortDevicesByConstroller(devices, controllers) {
    const result = {}

    // ссылка на датчик для редиса - df58a0f0-e65c-11ec-a481-d1d11162015d:/input/2
    // состоит из .device_.data_.uuid + ':' + .data_.address
    // получение контроллера .device_.data_.controller
    // проверка на совпадение uuid точки прохода .data_.access_point

    // console.log('sortedDevicesByConstroller', devices)

    const devicePattern = device => {
      const data = device.data_
      const dev = device.device_.data_

      return {
        access_point: data.access_point,
        type: data.type,
        controller: dev.controller,
        // поменять на html_value
        html_name: `${dev.name} -> ${data.name} (адрес ${data.address})`,
        // поменять на redis_value
        redis_value: `${dev.uuid}:${data.address}`
      }
    }

    // const getClusterControllers = devices => {
    //   const controllers = []
    //   Object.keys(devices).map(type => devices[type].forEach(device => controllers.push(device.device_.controller)))
    //   return [...new Set(controllers)] // Возвращаем только уникальные номера контроллеров
    // }

    const setDevicesByController = devices => {
      Object.keys(devices).map(type => devices[type].forEach(device => {
        const controller = device.device_.controller
        const type = device.data_.type
        result[controller][type] ? result[controller][type].push(devicePattern(device)) : result[controller][type] = [devicePattern(device)]
      }))
    }

    // const controllers = getClusterControllers(devices)

    // Создаем в result ключи для найденных контроллеров
    controllers.forEach(controller => result[controller] = {})
    // Сортируем устройства по контроллерам и преобразуем их в шаблон устройства для записи
    setDevicesByController(devices)

    // console.log('sortDevicesByConstroller result', result)
    return result
  }

  static async getDevices() {
    const result = {
      readers: [],
      inputs: [],
      locks: []
    }
    const devices = await DeviceModel.loadAll()

    devices.forEach(device => {
      device.subdevices.forEach(subdev => {
        switch (subdev.type) {
          case 'reader': result.readers.push(subdev); break
          case 'button':
          case 'open_sensor':
          case 'input': result.inputs.push(subdev); break
          case 'lock': result.locks.push(subdev); break
          default: break
        }
      })
    })

    return result
  }

  // static async getDevices() {
  //   // input
  //   // lock
  //   // reader
  //   const result = {}
  //   // await DeviceModel.loadByController
  //   const devices = await DeviceModel.loadAll() // Получение всех устройств: кнопок и датчиков
  //   devices.forEach(device => {
  //     result[device.data_.controller] ? result[device.data_.controller].push(...device.subdevices_) : result[device.data_.controller] = [...device.subdevices_]
  //   })
  //   return result
  // }

  // TODO нужно добавить в общие данные точек прохода
  // Как выглядит запись при добавлении устройства распознования номера
  // side_a_lpr: '6ea99202-6f10-11ed-aa62-61caaaaa64c1',
  // side_b_lpr: 'd023d5d2-6f11-11ed-aa62-61caaaaa64c1',

  static getLicensePlateRecognitionDevices() {
    return new Promise((resolve, reject) => {
      LicensePlateRecognitionModel.loadAll()
        .then(devices => resolve(devices))
        .catch(err => reject(err))
    })
  }

  // Список контроллеров в кластере (возможно отличается от всего списка контроллеров)
  static async getClusterControllers() {
    return m.request({
      method: 'GET',
      url: '/api/v1/vpn/members',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(data => data.vpn_members.map(controller => controller.serial))
      .catch(err => err)
  }

  static getTerraValues(points) {
    // Список свойств территории, которые могу оказаться у точки
    const result = { zona: [], floor: [], building: [] }
    const terraTypes = ['terra', 'side_a_terra', 'side_b_terra']
    points.forEach(point => {
      for (const value of terraTypes) {
        let data = ''
        if (point[value]) data = point[value] // Ищем, какие свойства из terraTypes есть у текущей точки
        if (data) { // При наличии свойства делим на 3 части, значения которых строго привязаны по месту в строке через ":" к определенному свойству zona:floor:building
          data = data.split(':')
          if (data[0]) result.zona.push(data[0])
          if (data[1]) result.floor.push(data[1])
          if (data[2]) result.building.push(data[2])
        }
      }
    })
    // Фильтруем массивы на неповторение значений и сортируем его по возрастанию
    Object.keys(result).forEach(key => result[key] = [...new Set(result[key])].sort())
    // for (const key in result) {
    //   result[key] = [...new Set(result[key])].sort()
    // }
    return result
  }
}

export default AccessPoints
