'use strict'
import m from 'mithril'

export default class DeviceSearch {
  constructor() {
    this.status_ = 'STARTED'
  }

  oncreate() {
    
  }

  view() {
    return m('device_search', [
      m('p.h3.text-center', 'Поиск устройств')
    ])
  }
}
