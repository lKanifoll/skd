import m from 'mithril'
import Util from '../../utils/util'
import AuthService from '../../services/auth'
import DeviceModel from '../device'
import LicensePlateRecognitionModel from '../license-plate-recognition'
import VpnMember from '../vpn-members'

export default class AccessPointListModel {
  /**
   * Получение списка всех точек прохода
   * @return {Promise} promise with array of access points or error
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
   * Получение набора данных для точек прохода (контроллеры, устройства)
   * @return {Object}
   */
  static async getPointsData(points) {
    const controller_list = await VpnMember.loadAll().then(data => data.members.map(member => member.serial)).catch(err => {
      console.log(err)
      // TODO написать компонент для вывода сообщений
      // Messanger.sendMessageError('Ошибка запроса контроллеров')
      // В данном случае вернуть пустой массив []
      // Так же в других поменять промисы на обычный м.реквест с возвратом пустых значений и вывода ошибок в сообщение
      return []
    })

    const lpr_list = await LicensePlateRecognitionModel.loadAll().catch(err => {
      console.log(err)
      return []
    })
    const sorted_lpr_by_uuid = LicensePlateRecognitionModel.getLpr(lpr_list)

    const devices = await AccessPointListModel.getDevices()
    const sorted_devices_by_controller = AccessPointListModel.sortDevicesByController(devices, controller_list)

    return {
      // controllers,
      controller_list,
      devices,
      sorted_devices_by_controller,
      lpr_list,
      sorted_lpr_by_uuid,
      points: AccessPointListModel.getPointsDataForFilter(points), // Доработать это свойсто и переименовать // Используется в isExists
      // поместить ...AccessPoints.getTerraValues(points) в объект terra
      ...AccessPointListModel.getTerraValues(points)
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

  /**
   * Получение отсортированных устройств по контроллеру
   * @return {Object}
   */
  static sortDevicesByController(devices, controllers) {
    const result = {}

    const devicePattern = device => {
      const data = device.data_
      const dev = device.device_.data_

      return {
        access_point: data.access_point,
        type: data.type,
        controller: dev.controller,
        // поменять на html_value
        html_name: `${dev.name} -> ${data.name} (адрес ${data.address})`,
        redis_value: `${dev.uuid}:${data.address}`
      }
    }

    const setDevicesByController = () => {
      Object.keys(devices).map(type => devices[type].forEach(device => {
        const controller = device.device_.controller
        const deviceType = device.data_.type
        if (!result[controller]) return
        if (result[controller][deviceType]) result[controller][deviceType].push(devicePattern(device))
        else result[controller][deviceType] = [devicePattern(device)]
      }))
    }

    // Создаем в result ключи для найденных контроллеров
    controllers.forEach(controller => { result[controller] = {} })
    // Сортируем устройства по контроллерам и преобразуем их в шаблон устройства для записи
    setDevicesByController()

    return result
  }

  /**
   * Получение отсортированных устройств по типу
   * @return {Object}
   */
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

  /**
   * Получение территориальных данных
   * @return {Object}
   */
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
    Object.keys(result).forEach(key => { result[key] = [...new Set(result[key])].sort() })
    return result
  }
}
