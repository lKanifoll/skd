import AuthService from '../services/auth'
import CardList from '../components/card/card-list'
import CardForm from '../components/card/card-add'
import CardExport from '../components/card/card-export'
import CardImport from '../components/card/card-import'
import CardsMassEditor from '../components/card/cards-mass-editor'
import StaffList from '../components/staff/staff-list'
import StaffExport from '../components/staff/staff-export'
import StaffImport from '../components/staff/staff-import'
import StaffMassEditor from '../components/staff/staff-mass-editor'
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
import AccessPointList from '../components/access-point/access-point-list'
import SkdNotifications from '../components/skd/skd-notifications'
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
import Localized from './localiztion'

const localized = new Localized()
const controller_settings = {
  path: 'controller', name: localized.submenuController
}

if (process.env.PC_VERSION) {
  controller_settings.submenu = [
    { path: 'info', name: localized.submenuAbout, component: ControllerInfo },
    { path: 'network', name: localized.submenuNetwork, component: ControllerNetwork },
    { path: 'date_time', name: localized.submenuDateTime, component: ControllerDateTime },
    { path: 'firmware_update', name: localized.submenuUpdate, component: [ControllerFirmwareUpdate, 'br', ControllerOsdpUpdate] },
    { path: 'onvif', name: localized.submenuONVIF, component: ControllerOnvif },
    { path: 'certificate', name: localized.submenuSSL, component: ControllerCertificate },
    { path: 'log', name: localized.submenuSysLog, component: ControllerSystemLog },
    { path: 'reboot', name: localized.submenuReboot, component: ControllerReboot },
    { path: 'licence', name: localized.submenuLicence, component: ControllerLicence },
    { path: 'skd_backup', name: localized.submenuBackup, component: ControllerBackup },
  ]
} else {
  controller_settings.submenu = [
    { path: 'info', name: localized.submenuAbout, component: ControllerInfo },
    { path: 'network', name: localized.submenuNetwork, component: ControllerNetwork },
    { path: 'date_time', name: localized.submenuDateTime, component: ControllerDateTime },
    { path: 'osdp', name: localized.submenuSettingOSDP, component: ControllerOsdp },
    { path: 'osdp_stats', name: localized.submenuControlOSDP, component: ControllerOsdpStats },
    { path: 'device_search', name: localized.submenuSearchDevice, component: DeviceSearch },
    { path: 'firmware_update', name: localized.submenuUpdate, component: [ControllerFirmwareUpdate, 'br', ControllerOsdpUpdate] },
    { path: 'onvif', name: localized.submenuONVIF, component: ControllerOnvif },
    { path: 'certificate', name: localized.submenuSSL, component: ControllerCertificate },
    { path: 'log', name: localized.submenuSysLog, component: ControllerSystemLog },
    { path: 'reboot', name: localized.submenuReboot, component: ControllerReboot },
    { path: 'licence', name: localized.submenuLicence, component: ControllerLicence },
    { path: 'skd_backup', name: localized.submenuBackup, component: ControllerBackup },
  ]
}

const roleMenu = {
  admin: [
    {
      path: 'home-page',
      name: '',
      hidden: true,
      submenu: [
        { path: '/employee/add', name: localized.submenuAddStaff, icon: 'i.fas.fa-user.mr-2' },
        { path: '/cards/add', name: localized.submenuAddCard, icon: 'i.far.fa-id-card.mr-2' },
        { path: '/skd/access_points', name: localized.submenuAccessPoint, icon: 'i.fas.fa-door-open.mr-2' },
        { path: '/skd/directories', name: localized.submenuDirectories, icon: 'i.fas.fa-book.mr-2' },
        { path: '/skd/auth_users', name: localized.submenuAuthUser, icon: 'i.fas.fa-sign-in-alt.mr-2' },
      ]
    },
    {
      path: 'staff',
      name: localized.topMenuStaff,
      submenu: [
        { path: 'search', name: localized.submenuSearch, component: StaffList },
        { path: 'export', name: localized.submenuExport, component: StaffExport },
        { path: 'import', name: localized.submenuImport, component: StaffImport },
        {
          path: 'editor', name: localized.submenuEditor, hidden: true, component: StaffMassEditor
        }
      ]
    },
    {
      path: 'cards',
      name: localized.topMenuCard,
      submenu: [
        { path: 'list', name: localized.submenuSearch, component: CardList },
        { path: 'add', name: localized.submenuAdd, component: CardForm },
        { path: 'export', name: localized.submenuExport, component: CardExport },
        { path: 'import', name: localized.submenuImport, component: CardImport },
        {
          path: 'editor', name: localized.submenuEditor, hidden: true, component: CardsMassEditor
        }
      ]
    },
    { path: 'journal', name: localized.topMenuJournal },
    { path: 'security_post', name: localized.topMenuSecurity },
    { path: 'access_control_plan_viewer', name: localized.topMenuPlan },
    {
      path: 'reports',
      name: localized.topMenuReport,
      submenu: [
        { path: 'tt_report_configs', name: localized.submenuReportConfig, component: TtReportConfigs },
        { path: 'period_tt_report', name: localized.submenuReportPeriod, component: PeriodTtReport },
        { path: 'daily_tt_report', name: localized.submenuReportDaily, component: DailyTtReport },
        { path: 'tt_export', name: localized.submenuReportExport, component: TimeTrackingExport },
        { path: 'access_export', name: localized.submenuAccessExport, component: AccessExport },
      ]
    },
    {
      path: 'admin',
      name: localized.topMenuAdmin,
      submenu: [
        { path: 'access_profiles', name: localized.submenuAccessProfiles, component: AccessProfileList },
        { path: 'schedules', name: localized.submenuSchedules, component: ScheduleList },
        { path: 'tmp_access', name: localized.submenuTmpAccess, component: TemporaryAccess }
      ]
    },
    {
      path: 'skd',
      name: localized.topMenuSKD,
      submenu: [
        { path: 'cluster', name: localized.submenuCluster, component: [SkdVpn, 'br', SkdControllerSearch] },
        { path: 'device_list', name: localized.submenuDeviceList, component: DeviceList },
        { path: 'osdp_lines_backup', name: localized.submenuOsdpBackup, component: OsdpLinesBackup },
        { path: 'notifications', name: localized.submenuNotification, component: SkdNotifications },
        { path: 'access_points', name: localized.submenuAccessPoint, component: AccessPointList },
        { path: 'access_points_automations', name: localized.submenuAccessPointAuto, component: AccessPointsAutomation },
        { path: 'directories', name: localized.submenuDirectories, component: SkdDirectories },
        { path: 'staff_properties', name: localized.submenuStaffProperties, component: SkdStaffProps },
        { path: 'auth_users', name: localized.submenuAuthUser, component: SkdAuthUsers },
        { path: 'r3', name: localized.submenuR3, component: SkdR3 },
        { path: 'license_plate_recognition', name: localized.submenuLicensePlateRecognition, component: LicensePlateRecognition },
        { path: 'biometry', name: localized.submenuBio, component: Biometry },
        { path: 'access_control_plans', name: localized.submenuAccessPlan, component: AddressMap },
      ]
    },
    controller_settings,
  ],
  manager: [
    {
      path: 'home-page',
      name: '',
      hidden: true,
      submenu: [
        { path: '/employee/add', name: localized.submenuAddStaff, icon: 'i.fas.fa-user.mr-2' },
        { path: '/cards/add', name: localized.submenuAddCard, icon: 'i.far.fa-id-card.mr-2' },
        { path: '/skd/directories', name: localized.submenuDirectories, icon: 'i.fas.fa-book.mr-2' },
      ]
    },
    {
      path: 'staff',
      name: localized.topMenuStaff,
      submenu: [
        { path: 'search', name: localized.submenuSearch, component: StaffList },
        { path: 'export', name: localized.submenuExport, component: StaffExport },
        { path: 'import', name: localized.submenuImport, component: StaffImport },
        { path: 'editor', name: localized.submenuEditor, component: StaffMassEditor }
      ]
    },
    {
      path: 'cards',
      name: localized.topMenuCard,
      submenu: [
        { path: 'list', name: localized.submenuSearch, component: CardList },
        { path: 'add', name: localized.submenuAdd, component: CardForm },
        { path: 'export', name: localized.submenuExport, component: CardExport },
        { path: 'import', name: localized.submenuImport, component: CardImport },
        {
          path: 'editor', name: localized.submenuEditor, hidden: true, component: CardsMassEditor
        }
      ]
    },
    { path: 'journal', name: localized.topMenuJournal },
    {
      path: 'reports',
      name: localized.topMenuReport,
      submenu: [
        { path: 'tt_report_configs', name: localized.submenuReportConfig, component: TtReportConfigs },
        { path: 'period_tt_report', name: localized.submenuReportPeriod, component: PeriodTtReport },
        { path: 'daily_tt_report', name: localized.submenuReportDaily, component: DailyTtReport },
        { path: 'tt_export', name: localized.submenuReportExport, component: TimeTrackingExport },
        { path: 'access_export', name: localized.submenuAccessExport, component: AccessExport }
      ]
    },
    {
      path: 'admin',
      name: localized.topMenuAdmin,
      submenu: [
        { path: 'access_profiles', name: localized.submenuAccessProfiles, component: AccessProfileList },
        { path: 'schedules', name: localized.submenuSchedules, component: ScheduleList },
        { path: 'tmp_access', name: localized.submenuTmpAccess, component: TemporaryAccess }
      ]
    },
    {
      path: 'skd',
      name: localized.topMenuSKD,
      submenu: [
        { path: 'directories', name: localized.submenuDirectories, component: SkdDirectories },
        { path: 'staff_properties', name: localized.submenuStaffProperties, component: SkdStaffProps },
      ]
    },
  ],
  user: [
    {
      path: 'home-page',
      name: '',
      hidden: true,
      submenu: [
        { path: '/journal', name: localized.topMenuJournal, icon: 'i.fas.fa-clipboard-list.mr-2' },
      ]
    },
    { path: 'security_post', name: localized.topMenuSecurity },
    { path: 'access_control_plan_viewer', name: localized.topMenuPlan },
    { path: 'journal', name: localized.topMenuJournal },
    {
      path: 'skd',
      name: localized.topMenuSKD,
      submenu: [
        { path: 'access_control_plans', name: localized.submenuAccessPlan, component: AddressMap },
      ]
    }
  ],
  installer: [
    {
      path: 'home-page',
      name: '',
      hidden: true,
      submenu: [
        { path: '/controller/info', name: localized.submenuAbout, icon: 'i.fas.fa-info-circle.mr-2' },
        { path: '/skd/access_points', name: localized.submenuAccessPoint, icon: 'i.fas.fa-door-open.mr-2' },
        { path: '/skd/directories', name: localized.submenuDirectories, icon: 'i.fas.fa-book.mr-2' },
      ]
    },
    {
      path: 'skd',
      name: localized.topMenuSKD,
      submenu: [
        { path: 'cluster', name: localized.submenuCluster, component: [SkdVpn, 'br', SkdControllerSearch] },
        { path: 'device_list', name: localized.submenuDeviceList, component: DeviceList },
        { path: 'notifications', name: localized.submenuNotification, component: SkdNotifications },
        { path: 'access_points', name: localized.submenuAccessPoint, component: AccessPointList },
        { path: 'access_points_automations', name: localized.submenuAccessPointAuto, component: AccessPointsAutomation },
        { path: 'r3', name: localized.submenuR3, component: SkdR3 }
      ]
    },
    controller_settings,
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
    return roleMenu[role].map(point => ({ path: point.path, name: point.name, hidden: point.hidden ? point.hidden : false }))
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
