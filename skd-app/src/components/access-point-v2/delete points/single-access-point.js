import m from 'mithril'
import AccessPoint from '../access-point'

export default class SingleAccessPoint extends AccessPoint {
  get type() { return 'single' }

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

  view() {
    return m('div', { class: 'access-point', id: `access-point:${this.point.uuid}` }, [
      this.html({ html: 'html_header' }),
      m('.access-point__body', [
        // TODO сделать вызов метода из фабрики компонентов с передачей в нее this
        this.htmlRenderPointByAlgorithm(this.pointsAlgorithms[this.point.type][this.point.mode])
      ])
    ])
  }
}
