'use strict'
import m from 'mithril'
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

const roleMenu = {
    admin: [
        { path: 'staff', name: 'Персонал', submenu: [
            { path: 'search', name: 'Поиск', component: m(StaffList)},
            { path: 'export', name: 'Экспорт', component: m(StaffExport)},
            { path: 'import', name: 'Импорт', component: m(StaffImport)},
            { path: 'editor', name: 'Редактор', component: m(StaffMassEditor)}
        ]},
        { path: 'cards', name: 'Карты', submenu: [
          { path: 'list', name: 'Поиск', component: m(CardList)},
          { path: 'add', name: 'Добавление', component: m(CardForm)},
          { path: 'export', name: 'Экспорт', component: m(CardExport)},
          { path: 'import', name: 'Импорт', component: m(CardImport)},
          { path: 'editor', name: 'Редактор', hidden: true, component: m(CardsMassEditor)}
        ]},
        { path: 'journal', name: 'Журнал событий'},
        { path: 'reports', name: 'Отчёты' },
        { path: 'admin', name: 'Администрирование доступа' },
        { path: 'skd', name: 'Настройки СКД' },
        { path: 'controller', name: 'Настройки контроллера'},
    ],
    manager: [
        { path: 'staff', name: 'Персонал', submenu: [
            { path: 'search', name: 'Поиск', component: 'StaffList'},
            { path: 'export', name: 'Экспорт', component: 'StaffExport'},
            { path: 'import', name: 'Импорт', component: 'StaffImport'},
            { path: 'editor', name: 'Редактор', component: 'StaffMassEditor'}
        ]},
        { path: 'cards', name: 'Карты' },
        { path: 'journal', name: 'Журнал событий' },
        { path: 'reports', name: 'Отчёты' },
        { path: 'admin', name: 'Администрирование доступа' },
        { path: 'skd', name: 'Настройки СКД' },
    ],
    operator: [
      { path: 'journal', name: 'Журнал событий' },
    ],
    service: [
      { path: 'journal', name: 'Журнал событий' },
      { path: 'skd', name: 'Настройки СКД' },
      { path: 'controller', name: 'Настройки контроллера'},
    ]
  }

class RoleManage {

    oninit(vnode) {
        const current_path = vnode.attrs.path
        this.role_ = AuthService.role

        if (AuthService.token && this.role_) {
            const i = roleMenu[this.role_].findIndex(point => { return point.path === current_path })
            this.menus_.mainMenu = roleMenu[this.role_].map(point => { return {path: point.path, name: point.name} })
            if (i != -1) this.menus_.subMenu = roleMenu[this.role_][i].submenu
        }
    }

    static getMenus(current_path) {
        const role = AuthService.role
        let menus = {mainMenu: [], subMenu: [] }
        if (AuthService.token) {
            const i = roleMenu[role].findIndex(point => { return point.path === current_path })
            menus.mainMenu = roleMenu[role].map(point => { return {path: point.path, name: point.name} })
            menus.subMenu = (i != -1) ? roleMenu[role][i].submenu : []
        }
        return menus
    }
}
export default RoleManage