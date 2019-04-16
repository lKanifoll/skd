'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import DeviceSearch from '../components/device/device-search'

export default {
  view: () => {
    return m('device_search_view', [
      m(Navigation, { path: 'device' }),
      m('br'),
      m('.container-fluid', [
        m(DeviceSearch)
      ]),
      m('br')
    ])
  }
}
