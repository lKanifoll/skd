import AbstractAccessPointModel from './abstract-access-point'

export default class SingleAccessPointModel extends AbstractAccessPointModel {
  constructor(data) {
    super()
    this.point = {
      uuid: '67fe4aa0-7469-11ed-bea2-1dba2656aa3f',
      name: 'На удаление од',
      privilege: 1,
      state: 'NORMAL',
      mode: 'default',
      type: 'single',
      identification_method: 'card'
    }
  }
}
