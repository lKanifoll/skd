import m from 'mithril'

export default class Service {
  constructor() {
    this.service = {}
  }

  oninit() {}

  view() {
    return m('monitoring', m('h1', 'Сервис'))
  }
}
