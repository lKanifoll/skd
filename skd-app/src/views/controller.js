'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import ControllerInfo from '../components/controller/controller-info'
import SideMenu from '../components/side-menu'
import ControllerNetwork from '../components/controller/controller-network'
import ControllerDateTime from '../components/controller/controller-date-time'
import DeviceSearch from '../components/device/device-search'
import ControllerFirmwareUpdate from '../components/controller/controller-firmware-update'
import ControllerOsdpUpdate from '../components/controller/controller-osdp-update'
import ControllerCertificate from '../components/controller/controller-certificate'
import ControllerSystemLog from '../components/controller/controller-system-log'
import ControllerOsdp from '../components/controller/controller-osdp'
import ControllerOsdpStats from '../components/controller/controller-osdp-stats'
import ControllerReboot from '../components/controller/controller-reboot'
import ControllerOnvif from '../components/controller/controller-onvif'
import ControllerLicence from '../components/controller/controller-licence'

const menus = [
  { path: 'info', name: 'О системе' },
  { path: 'network', name: 'Сеть' },
  { path: 'date_time', name: 'Дата/Время' },
  { path: 'osdp', name: 'Настройки OSDP' },
  { path: 'osdp_stats', name: 'Контроль связи OSDP' },
  { path: 'device_search', name: 'Поиск устройств' },
  { path: 'firmware_update', name: 'Обновление' },
  { path: 'onvif', name: 'ONVIF' },
  { path: 'certificate', name: 'SSL сертификаты' },
  { path: 'log', name: 'Системный журнал' },
  { path: 'reboot', name: 'Перезагрузка'},
  { path: 'licence', name: 'Лицензия' }
]

export default class ControllerConfigView {
  view() {
    let submenu
    let path
    switch (m.route.param('submenu')) {
      case 'network':
        submenu = m(ControllerNetwork)
        path = 'network'
        break
      case 'date_time':
        submenu = m(ControllerDateTime)
        path = 'date_time'
        break
      case 'device_search':
        submenu = m(DeviceSearch)
        path = 'device_search'
        break
      case 'firmware_update':
        submenu = m('div', m(ControllerFirmwareUpdate), m('br'), m(ControllerOsdpUpdate))
        path = 'firmware_update'
        break
      case 'certificate':
        submenu = m(ControllerCertificate)
        path = 'certificate'
        break
      case 'log':
        submenu = m(ControllerSystemLog)
        path = 'log'
        break
      case 'osdp':
        submenu = m('.container', m(ControllerOsdp))
        path = 'osdp'
        break
      case 'osdp_stats':
        submenu = m('.container', m(ControllerOsdpStats))
        path = 'osdp_stats'
        break
      case 'reboot':
        submenu = m('.container', m(ControllerReboot))
        path = 'reboot'
        break
      case 'onvif':
        submenu = m('.container', m(ControllerOnvif))
        path = 'onvif'
        break
      case 'licence':
        submenu = m('.container', m(ControllerLicence))
        path = 'licence'
        break
      default: submenu = m(ControllerInfo); path = 'info'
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
