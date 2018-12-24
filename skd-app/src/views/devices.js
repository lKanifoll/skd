'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import DeviceList from '../components/device-list'

export default {
  view: () => {
    return m('devices_view', [
      m(Navigation, { path: 'devices' }),
      m('br'),
      m('div', { class: 'container' }, m(DeviceList))
    ])
  }
}
