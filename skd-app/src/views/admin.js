'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import SideMenu from '../components/side-menu'
import AdminDirectories from '../components/admin/admin-directories'
import AdminStaffProps from '../components/admin/admin-staff-pops'
import ScheduleList from '../components/schedule/schedule-list'
import ScheduleCreate from '../components/schedule/schedule-create'
import AccessProfileList from '../components/access-profile/access-profile-list'

const menus = [
  { path: 'directories', name: 'Справочники' },
  { path: 'staff_properties', name: 'Поля персонала' },
  { path: 'access_profiles', name: 'Профили доступа' },
  { path: 'schedules', name: 'Расписания' },
  { path: 'schedule_create', name: 'Создать расписание' }
]

export default {
  view: () => {
    let submenu
    let path

    if (m.route.param('uuid')) {
      submenu = m(ScheduleCreate, { edit_form: true })
      path = 'schedules'
    } else {
      switch (m.route.param('submenu')) {
        case 'directories':
          submenu = m(AdminDirectories)
          path = 'directories'
          break
        case 'staff_properties':
          submenu = m(AdminStaffProps)
          path = 'staff_properties'
          break
        case 'schedules':
          submenu = m('.container', m(ScheduleList))
          path = 'schedules'
          break
        case 'schedule_create':
          submenu = m(ScheduleCreate)
          path = 'schedule_create'
          break
        case 'access_profiles':
          submenu = m(AccessProfileList)
          path = 'access_profiles'
          break
        default: submenu = m(AdminDirectories); path = 'directories'
      }
    }

    return m('admin_view', [
      m(Navigation, { path: 'admin' }),
      m('.container-fluid', [
        m('.row', [
          m('.col-md-2.mb-2', m(SideMenu, { path: path, base_path: '/admin', menus })),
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
