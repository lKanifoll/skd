'use strict'
import m from 'mithril'
import SideMenuView from '../components/side-menu-view'
import ControllerInfo from '../components/controller/controller-info'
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

export default class ControllerConfigView extends SideMenuView {
  constructor(vnode) {
    super(vnode)
    this.basePath_ = 'controller'
  }

  oninit() {
    this.menus_ = [
      { path: 'info', name: 'О системе', gen_vnode: () => m(ControllerInfo) },
      { path: 'network', name: 'Сеть', gen_vnode: () => m(ControllerNetwork) },
      { path: 'date_time', name: 'Дата/Время', gen_vnode: () => m(ControllerDateTime) },
      { path: 'osdp', name: 'Настройки OSDP', gen_vnode: () => m('.container', m(ControllerOsdp)) },
      { path: 'osdp_stats', name: 'Контроль связи OSDP', gen_vnode: () => m('.container', m(ControllerOsdpStats)) },
      { path: 'device_search', name: 'Поиск устройств', gen_vnode: () => m(DeviceSearch) },
      { path: 'firmware_update', name: 'Обновление', gen_vnode: () => m('div', m(ControllerFirmwareUpdate), m('br'), m(ControllerOsdpUpdate)) },
      { path: 'onvif', name: 'ONVIF', gen_vnode: () => m('.container', m(ControllerOnvif)) },
      { path: 'certificate', name: 'SSL сертификаты', gen_vnode: () => m(ControllerCertificate) },
      { path: 'log', name: 'Системный журнал', gen_vnode: () => m(ControllerSystemLog) },
      { path: 'reboot', name: 'Перезагрузка', gen_vnode: () => m('.container', m(ControllerReboot)) },
      { path: 'licence', name: 'Лицензия', gen_vnode: () => m('.container', m(ControllerLicence)) }
    ]
  }
}
