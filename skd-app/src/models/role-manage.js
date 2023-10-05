import AuthService from '../services/auth'
import CardList from '../components/card/card-list'
import CardForm from '../components/card/card-add'
import CardExport from '../components/card/card-export'
import CardImport from '../components/card/card-import'
import CardsMassEditor from '../components/card/cards-mass-editor'
import StaffList from '../components/staff/staff-list'
import VisitorsList from '../components/visitor/visitor-list'
import StaffExport from '../components/staff/staff-export'
import StaffImport from '../components/staff/staff-import'
import StaffMassEditor from '../components/staff/staff-mass-editor'
import VisitorMassEditor from '../components/visitor/visitor-mass-editor'
import AccessExport from '../components/reports/access-export'
import TimeTrackingExport from '../components/reports/time-tracking-export'
import DailyTtReport from '../components/reports/daily-tt-report'
import PeriodTtReport from '../components/reports/period-tt-report'
import TtReportConfigs from '../components/reports/tt-report-configs'
import ScheduleList from '../components/schedule/schedule-list'
import AccessProfileList from '../components/access-profile/access-profile-list'
import TemporaryAccess from '../components/access-profile/temporary-access'
import SkdAuthUsers from '../components/skd/skd-auth-users'
import DeviceList from '../components/device/device-list'
import SkdControllerSearch from '../components/skd/skd-controller-search'
import SkdVpn from '../components/skd/skd-vpn'
import SkdDirectories from '../components/skd/skd-directories'
import SkdStaffProps from '../components/skd/skd-staff-props'
import SkdVisitorsProps from '../components/skd/skd-visitors-props'
// import AccessPointList from '../components/access-point-v2/access-point-list'
import AccessPointList from '../components/access-point-v2/pages/access-point-list'
import SkdNotifications from '../components/skd/skd-notifications'
import SkdNotification from '../components/skd/skd-notification'
import AccessPointsAutomation from '../components/skd/skd-ap-automations'
import SkdR3 from '../components/skd/skd-r3'
import LicensePlateRecognition from '../components/skd/license-plate-recognition'
import Biometry from '../components/skd/biometry'
import OsdpLinesBackup from '../components/skd/osdp-lines-backup'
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
import ControllerBackup from '../components/controller/controller-backup'
import AddressMap from '../components/skd/access-control-plan/address-map'
import VisitorExport from '../components/visitor/visitor-export'
import VisitorImport from '../components/visitor/visitor-import'
import VisitorStatistic from '../components/visitor/visitor-statistic'
import SkdModules from '../components/skd-modules'
import DeviceState from '../components/monitoring/device-state'
import AccessPointState from '../components/monitoring/access-point-state'
import Service from '../components/monitoring/service'
import SystemMonitor from '../components/monitoring/system-monitor'

const controller_settings = {
  path: 'controller', name: 'Настройки контроллера', icon: 'i.fas.fa-cog'
}

const monitoring_settings = {
  path: 'monitoring',
  name: 'Диагностика и сервис',
  submenu: [
    { path: 'device_state', name: 'Состояние оборудования', component: DeviceState },
    { path: 'access_point_state', name: 'Состояние точек прохода', component: AccessPointState },
    { path: 'service', name: 'Сервис', component: Service },
    { path: 'system_monitor', name: 'Системный монитор', component: SystemMonitor }
  ]
}

if (process.env.PC_VERSION) {
  controller_settings.submenu = [
    { path: 'info', name: 'О системе', component: ControllerInfo },
    { path: 'network', name: 'Сеть', component: ControllerNetwork },
    { path: 'date_time', name: 'Дата/Время', component: ControllerDateTime },
    { path: 'firmware_update', name: 'Обновление', component: [ControllerFirmwareUpdate, 'br', ControllerOsdpUpdate] },
    { path: 'onvif', name: 'ONVIF', component: ControllerOnvif },
    { path: 'certificate', name: 'SSL сертификаты', component: ControllerCertificate },
    { path: 'log', name: 'Системный журнал', component: ControllerSystemLog },
    { path: 'reboot', name: 'Перезапуск/Сброс', component: ControllerReboot },
    { path: 'licence', name: 'Лицензия', component: ControllerLicence },
    { path: 'skd_backup', name: 'Резервирование', component: ControllerBackup },
  ]
} else {
  controller_settings.submenu = [
    { path: 'info', name: 'О системе', component: ControllerInfo },
    { path: 'network', name: 'Сеть', component: ControllerNetwork },
    { path: 'date_time', name: 'Дата/Время', component: ControllerDateTime },
    { path: 'osdp', name: 'Настройки OSDP', component: ControllerOsdp },
    { path: 'device_search', name: 'Поиск устройств', component: DeviceSearch },
    { path: 'osdp_stats', name: 'Контроль связи OSDP', component: ControllerOsdpStats },
    { path: 'firmware_update', name: 'Обновление', component: [ControllerFirmwareUpdate, 'br', ControllerOsdpUpdate] },
    { path: 'onvif', name: 'ONVIF', component: ControllerOnvif },
    { path: 'certificate', name: 'SSL сертификаты', component: ControllerCertificate },
    { path: 'log', name: 'Системный журнал', component: ControllerSystemLog },
    { path: 'reboot', name: 'Перезапуск/Сброс', component: ControllerReboot },
    { path: 'licence', name: 'Лицензия', component: ControllerLicence },
    { path: 'skd_backup', name: 'Резервирование', component: ControllerBackup },
  ]
}

const roleMenu = {
  admin: [
    {
      path: 'home-page',
      name: '',
      hidden: true,
      submenu: [
        { path: '/employee/add', name: 'Добавить сотрудника', icon: 'i.fas.fa-user.mr-2' },
        { path: '/visitor/add', name: 'Добавить посетителя', icon: 'i.fas.fa-user.mr-2' },
        { path: '/cards/add', name: 'Добавить идентификатор', icon: 'i.far.fa-id-card.mr-2' },
        { path: '/skd/access_points', name: 'Точки прохода', icon: 'i.fas.fa-door-open.mr-2' },
        { path: '/skd/directories', name: 'Справочники', icon: 'i.fas.fa-book.mr-2' },
        { path: '/skd/auth_users', name: 'Профили входа', icon: 'i.fas.fa-sign-in-alt.mr-2' },
      ]
    },
    {
      path: 'staff',
      name: 'Сотрудники',
      submenu: [
        { path: 'search', name: 'Поиск', component: StaffList },
        { path: 'export', name: 'Экспорт', component: StaffExport },
        { path: 'import', name: 'Импорт', component: StaffImport },
        {
          path: 'editor', name: 'Редактор', hidden: true, component: StaffMassEditor
        }
      ]
    },
    {
      path: 'visitors',
      name: 'Посетители',
      submenu: [
        {
          path: 'search', name: 'Поиск', component: VisitorsList
        },
        {
          path: 'export', name: 'Экспорт', component: VisitorExport
        },
        {
          path: 'import', name: 'Импорт', component: VisitorImport
        },
        {
          path: 'editor', name: 'Редактор', hidden: true, component: VisitorMassEditor
        },
        {
          path: 'statistic', name: 'Статистика', component: VisitorStatistic
        },
      ]
    },
    {
      path: 'cards',
      name: 'Идентификаторы',
      submenu: [
        { path: 'list', name: 'Поиск', component: CardList },
        { path: 'add', name: 'Добавление', component: CardForm },
        { path: 'export', name: 'Экспорт', component: CardExport },
        { path: 'import', name: 'Импорт', component: CardImport },
        {
          path: 'editor', name: 'Редактор', hidden: true, component: CardsMassEditor
        }
      ]
    },
    { path: 'journal', name: 'Журнал событий' },
    { path: 'security_post', name: 'Пост охраны' },
    { path: 'access_control_plan_viewer', name: 'План' },
    {
      path: 'reports',
      name: 'Отчёты',
      submenu: [
        { path: 'tt_report_configs', name: 'Настройки отчётов УРВ', component: TtReportConfigs },
        { path: 'period_tt_report', name: 'Отчёт УРВ за период', component: PeriodTtReport },
        { path: 'daily_tt_report', name: 'Дневной отчёт УРВ', component: DailyTtReport },
        { path: 'tt_export', name: 'Настройка экспорта данных УРВ', component: TimeTrackingExport },
        { path: 'access_export', name: 'Экспорт событий доступа', component: AccessExport },
      ]
    },
    {
      path: 'admin',
      name: 'Администрирование доступа',
      submenu: [
        { path: 'access_profiles', name: 'Профили доступа', component: AccessProfileList },
        { path: 'schedules', name: 'Расписания', component: ScheduleList },
        { path: 'tmp_access', name: 'Разовый доступ', component: TemporaryAccess }
      ]
    },
    {
      path: 'skd',
      name: 'Настройки СКД',
      submenu: [
        { path: 'cluster', name: 'Управление кластером', component: [SkdVpn, 'br', SkdControllerSearch] },
        { path: 'device_list', name: 'Карта устройств', component: DeviceList },
        { path: 'osdp_lines_backup', name: 'Резервирование OSDP линий', component: OsdpLinesBackup },
        { path: 'notifications', name: 'Предупреждения и тревоги', component: SkdNotifications },
        { path: 'access_points', name: 'Точки прохода', component: AccessPointList },
        { path: 'notification', name: 'Оповещение', component: SkdNotification },
        { path: 'skd_modules', name: 'Алгоритмы СКУД', component: SkdModules },
        { path: 'access_points_automations', name: 'Автоматизация', component: AccessPointsAutomation },
        { path: 'directories', name: 'Справочники', component: SkdDirectories },
        { path: 'staff_properties', name: 'Поля сотрудников', component: SkdStaffProps },
        { path: 'visitor_properties', name: 'Поля посетителей', component: SkdVisitorsProps },
        { path: 'auth_users', name: 'Профили входа', component: SkdAuthUsers },
        { path: 'r3', name: 'Интеграция с R3', component: SkdR3 },
        { path: 'license_plate_recognition', name: 'Распознавание номеров', component: LicensePlateRecognition },
        { path: 'biometry', name: 'Биометрия', component: Biometry },
        { path: 'access_control_plans', name: 'Графплан', component: AddressMap },
      ]
    },
    controller_settings,
    monitoring_settings
  ],
  manager: [
    {
      path: 'home-page',
      name: '',
      hidden: true,
      submenu: [
        { path: '/employee/add', name: 'Добавить сотрудника', icon: 'i.fas.fa-user.mr-2' },
        { path: '/visitor/add', name: 'Добавить посетителя', icon: 'i.fas.fa-user.mr-2' },
        { path: '/cards/add', name: 'Добавить идентификатор', icon: 'i.far.fa-id-card.mr-2' },
        { path: '/skd/directories', name: 'Справочники', icon: 'i.fas.fa-book.mr-2' },
      ]
    },
    {
      path: 'staff',
      name: 'Сотрудники',
      submenu: [
        { path: 'search', name: 'Поиск', component: StaffList },
        { path: 'export', name: 'Экспорт', component: StaffExport },
        { path: 'import', name: 'Импорт', component: StaffImport },
        { path: 'editor', name: 'Редактор', component: StaffMassEditor }
      ]
    },
    {
      path: 'visitors',
      name: 'Посетители',
      submenu: [
        {
          path: 'search', name: 'Поиск', component: VisitorsList
        },
        {
          path: 'export', name: 'Экспорт', component: VisitorExport
        },
        {
          path: 'import', name: 'Импорт', component: VisitorImport
        },
        {
          path: 'editor', name: 'Редактор', component: VisitorMassEditor
        },
      ]
    },
    {
      path: 'cards',
      name: 'Идентификаторы',
      submenu: [
        { path: 'list', name: 'Поиск', component: CardList },
        { path: 'add', name: 'Добавление', component: CardForm },
        { path: 'export', name: 'Экспорт', component: CardExport },
        { path: 'import', name: 'Импорт', component: CardImport },
        {
          path: 'editor', name: 'Редактор', hidden: true, component: CardsMassEditor
        }
      ]
    },
    { path: 'journal', name: 'Журнал событий' },
    {
      path: 'reports',
      name: 'Отчёты',
      submenu: [
        { path: 'tt_report_configs', name: 'Настройки отчётов УРВ', component: TtReportConfigs },
        { path: 'period_tt_report', name: 'Отчёт УРВ за период', component: PeriodTtReport },
        { path: 'daily_tt_report', name: 'Дневной отчёт УРВ', component: DailyTtReport },
        { path: 'tt_export', name: 'Настройка экспорта данных УРВ', component: TimeTrackingExport },
        { path: 'access_export', name: 'Экспорт событий доступа', component: AccessExport }
      ]
    },
    {
      path: 'admin',
      name: 'Администрирование доступа',
      submenu: [
        { path: 'access_profiles', name: 'Профили доступа', component: AccessProfileList },
        { path: 'schedules', name: 'Расписания', component: ScheduleList },
        { path: 'tmp_access', name: 'Разовый доступ', component: TemporaryAccess }
      ]
    },
    {
      path: 'skd',
      name: 'Настройки СКД',
      submenu: [
        { path: 'directories', name: 'Справочники', component: SkdDirectories },
        { path: 'staff_properties', name: 'Поля сотрудников', component: SkdStaffProps },
        { path: 'visitor_properties', name: 'Поля посетителей', component: SkdVisitorsProps },
      ]
    },
  ],
  user: [
    {
      path: 'home-page',
      name: '',
      hidden: true,
      submenu: [
        { path: '/journal', name: 'Журнал событий', icon: 'i.fas.fa-clipboard-list.mr-2' },
      ]
    },
    { path: 'security_post', name: 'Пост охраны' },
    { path: 'access_control_plan_viewer', name: 'План' },
    { path: 'journal', name: 'Журнал событий' },
  ],
  installer: [
    {
      path: 'home-page',
      name: '',
      hidden: true,
      submenu: [
        { path: '/controller/info', name: 'О системе', icon: 'i.fas.fa-info-circle.mr-2' },
        { path: '/skd/access_points', name: 'Точки прохода', icon: 'i.fas.fa-door-open.mr-2' },
        { path: '/skd/directories', name: 'Справочники', icon: 'i.fas.fa-book.mr-2' },
      ]
    },
    {
      path: 'skd',
      name: 'Настройки СКД',
      submenu: [
        { path: 'cluster', name: 'Управление кластером', component: [SkdVpn, 'br', SkdControllerSearch] },
        { path: 'device_list', name: 'Карта устройств', component: DeviceList },
        { path: 'notifications', name: 'Предупреждения и тревоги', component: SkdNotifications },
        { path: 'access_points', name: 'Точки прохода', component: AccessPointList },
        { path: 'notification', name: 'Оповещение', component: SkdNotification },
        { path: 'access_points_automations', name: 'Автоматизация', component: AccessPointsAutomation },
        { path: 'r3', name: 'Интеграция с R3', component: SkdR3 }
      ]
    },
    controller_settings,
    monitoring_settings
  ]
}

export default class RoleManage {
  constructor() {
    this.menus_ = { mainMenu: [], subMenu: [] }
  }

  getMenus(current_path) {
    const role = AuthService.role
    if (AuthService.token) {
      const i = roleMenu[role].findIndex(point => point.path === current_path)
      this.menus_.mainMenu = roleMenu[role].map(point => ({ path: point.path, name: point.name }))
      this.menus_.subMenu = (i !== -1) ? roleMenu[role][i].submenu : []
    }
    return this.menus_
  }

  getMainMenu(role) {
    return roleMenu[role].map(point => ({
      path: point.path,
      name: point.name,
      hidden: point.hidden ? point.hidden : false,
      icon: point.icon
    }))
  }

  getSubMenu(current_path) {
    let submenu = []
    if (AuthService.token) {
      const role = AuthService.role
      const i = roleMenu[role].findIndex(point => point.path === current_path)
      submenu = (i !== -1) ? roleMenu[role][i].submenu : []
    }
    return submenu
  }

  errorRoute() {
    const role = AuthService.role
    return roleMenu[role][0].submenu[0].path
  }
}
