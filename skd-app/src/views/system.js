'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import SystemInfo from '../components/system/system-info'
import SideMenu from '../components/side-menu'
import SystemNetwork from '../components/system/system-network'
import SystemDateTime from '../components/system/system-date-time'
import SystemAuthUsers from '../components/system/system-auth-users'
import DeviceList from '../components/device/device-list'
import DeviceSearch from '../components/device/device-search'
import SystemFirmwareUpdate from '../components/system/system-firmware-update'
import SystemOsdpUpdate from '../components/system/system-osdp-update'
import SystemCertificate from '../components/system/system-certificate'
import SystemLog from '../components/system/system-log'
import SystemControllerSearch from '../components/system/system-controller-search'
import SystemVpn from '../components/system/system-vpn'

const menus = [
  { path: 'info', name: 'О системе' },
  { path: 'network', name: 'Сетевая конфигурация' },
  { path: 'date_time', name: 'Дата/Время' },
  { path: 'auth_users', name: 'Пользователи' },
  { path: 'device_list', name: 'Устройства' },
  { path: 'device_search', name: 'Поиск устройств' },
  { path: 'controller_search', name: 'Сеть контроллеров' },
  { path: 'firmware_update', name: 'Обновление' },
  { path: 'certificate', name: 'SSL сертификаты' },
  { path: 'log', name: 'Системный журнал' }
]

export default class SystemView {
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
      case 'auth_users':
        submenu = m(SystemAuthUsers)
        path = 'auth_users'
        break
      case 'device_list':
        submenu = m('#device_list_container', m(DeviceList))
        path = 'device_list'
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
      default: submenu = m(SystemInfo); path = 'info'
    }

    return m('admin_view', [
      m(Navigation, { path: 'system' }),
      m('.container-fluid', [
        m('.row', [
          m('.col-md-2.mb-2', m(SideMenu, { path: path, base_path: '/system', menus })),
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
