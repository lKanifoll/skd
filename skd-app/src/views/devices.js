'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import DeviceList from '../components/device/device-list'

export default {
  view: () => {
    return m('devices_view', [
      m(Navigation, { path: 'device' }),
      m('br'),
      m('#device_list_container', m('.container', m(DeviceList)))
    ])
  }
}
