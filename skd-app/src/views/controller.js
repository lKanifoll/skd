'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import SystemInfo from '../components/system/system-info'
import SideMenu from '../components/side-menu'
import SystemNetwork from '../components/system/system-network'
import SystemDateTime from '../components/system/system-date-time'
import DeviceSearch from '../components/device/device-search'
import SystemFirmwareUpdate from '../components/system/system-firmware-update'
import SystemOsdpUpdate from '../components/system/system-osdp-update'
import SystemCertificate from '../components/system/system-certificate'
import SystemLog from '../components/system/system-log'
import SystemSync from '../components/system/system-sync'
import SystemOsdp from '../components/system/system-osdp'

const menus = [
  { path: 'info', name: 'О системе' },
  { path: 'network', name: 'Сеть' },
  { path: 'date_time', name: 'Дата/Время' },
  { path: 'device_search', name: 'Поиск устройств' },
  { path: 'firmware_update', name: 'Обновление' },
  { path: 'certificate', name: 'SSL сертификаты' },
  { path: 'log', name: 'Системный журнал' },
  // { path: 'sync', name: 'Синхронизация данных' },
  { path: 'osdp', name: 'Настройки OSDP' }
]

export default class ControllerConfigView {
  view() {
    let submenu
    let path
    switch (m.route.param('submenu')) {
      case 'network':
        submenu = m(SystemNetwork)
        path = 'network'
        break
      case 'date_time':
        submenu = m(SystemDateTime)
        path = 'date_time'
        break
      case 'device_search':
        submenu = m(DeviceSearch)
        path = 'device_search'
        break
      case 'firmware_update':
        submenu = m('div', m(SystemFirmwareUpdate), m('br'), m(SystemOsdpUpdate))
        path = 'firmware_update'
        break
      case 'certificate':
        submenu = m(SystemCertificate)
        path = 'certificate'
        break
      case 'log':
        submenu = m(SystemLog)
        path = 'log'
        break
      case 'controller_search':
        submenu = m('div', m(SystemVpn), m('br'), m(SystemControllerSearch))
        path = 'controller_search'
        break
      case 'sync':
        submenu = m('.container', m(SystemSync))
        path = 'sync'
        break
      case 'osdp':
        submenu = m('.container', m(SystemOsdp))
        path = 'osdp'
        break
      default: submenu = m(SystemInfo); path = 'info'
    }

    return m('admin_view', [
      m(Navigation, { path: 'controller' }),
      m('.container-fluid', [
        m('.row', [
          m('.col-md-2.mb-2', m(SideMenu, { path: path, base_path: '/controller', menus })),
          m('.col-md-10', [
            m('br'),
            submenu
          ])
        ])
      ]),
      m('br')
    ])
  }
}
