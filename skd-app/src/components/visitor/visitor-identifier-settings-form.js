import m from 'mithril'
import { DateTime } from 'luxon'
import Auth from '../../services/auth'

// TODO: Вынести одинаковую логику и стили для staff и visitor
export default class VisitorsIdentifierSettingsForm {
  constructor(vnode) {
    this.pressButton = vnode.attrs.on_button_press || (() => {})
    this.format = vnode.attrs.format
    this.type = vnode.attrs.type || 'create'

    this.defaultSettings = {
      privilege: '1',
      disposable: 'false',
      comment: `Добавлена ${Auth.login} ${DateTime.local().toFormat('yyyy-LL-dd').split('-').reverse()
        .join('-')}`,
      active_from: DateTime.local().startOf('day').toFormat('yyyy-LL-dd'),
      active_to: DateTime.local().endOf('day').toFormat('yyyy-LL-dd'),
      no_expire_delete: false,
      ext_privileges: []
    }
    this.settings = {}

    this.privileges = {
      SET_AP_STATE: {
        value: 'SET_AP_STATE',
        text: 'Установка режима точек прохода (кроме постановки/снятия режима охраны)',
        state: ''
      },
      SET_ON_GUARD: {
        value: 'SET_ON_GUARD',
        text: 'Постановка точки прохода на охрану',
        state: ''
      },
      UNSET_ON_GUARD: {
        value: 'UNSET_ON_GUARD',
        text: 'Снятие точки прохода с охраны',
        state: ''
      },
      START_AUTOMATION: {
        value: 'START_AUTOMATION',
        text: 'Запуск автоматизации',
        state: ''
      },
      CONFIRM_ACCESS: {
        value: 'CONFIRM_ACCESS',
        text: 'Подтверждение прохода',
        state: ''
      },
      EASY_ACCESS: {
        value: 'EASY_ACCESS',
        text: 'Упрощенный проход',
        state: ''
      },
    }

    this.init()
  }

  init() {
    this.settings = { ...this.defaultSettings }
  }

  hideCardForm() {
    const el = this.type === 'edit' ? document.getElementById('edit-form') : document.querySelector('.staff-cards-settings-form')
    if (el) el.style.display = 'none'
  }

  onupdate(vnode) {
    // Сохраняем текущие настройки при обновлении, пока модальное окно закрыто
    if (this.type === 'edit' && document.getElementById('edit-form').style.display !== 'flex') {
      this.settings = { ...vnode.attrs.settings }
      this.settings.ext_privileges?.forEach(value => {
        this.privileges[value].state = true
      })
    }

    const changeFormat = this.format !== vnode.attrs.format
    this.format = vnode.attrs.format
    if (changeFormat) {
      if (this.format === 'card') {
        this.settings.active_to = DateTime.local().endOf('day').plus({ years: 5 }).toFormat('yyyy-LL-dd')
      } else {
        this.settings.active_to = DateTime.local().endOf('day').toFormat('yyyy-LL-dd')
      }
    }
  }

  componentInput(prop) {
    return m('div', { class: 'staff-cards-settings-form__box' }, [
      m('label', { class: 'staff-cards-settings-form__label' }, prop.label),
      m('input', {
        class: 'staff-cards-settings-form__input',
        autocomplete: 'off',
        value: this.settings[prop.attr] || '',
        oninput: m.withAttr('value', value => {
          this.settings[prop.attr] = value
        })
      })
    ])
  }

  componentSelect(prop) {
    let multiple = ''
    let single = ''
    // eslint-disable-next-line no-unused-expressions
    String(this.settings[prop.attr]) === 'false' ? multiple = 'selected' : single = 'selected'
    return m('div', { class: 'staff-cards-settings-form__box' }, [
      m('label', { class: 'staff-cards-settings-form__label' }, prop.label),
      m('i', { class: 'staff-cards-settings-form__icon-arrow fas fa-angle-down' }),
      m('select', {
        class: 'staff-cards-settings-form__input staff-cards-settings-form__select',
        oninput: m.withAttr('value', value => {
          this.settings[prop.attr] = value
        }),
      }, [
        m('option', { value: 'false', selected: multiple }, 'Многоразовый'),
        m('option', { value: 'true', selected: single }, 'Разовый')
      ])
    ])
  }

  componentDate(prop) {
    const { min, max } = prop

    return m('div', { class: 'staff-cards-settings-form__box' }, [
      m('label', { class: 'staff-cards-settings-form__label' }, prop.label),
      m('input', {
        min,
        max,
        class: 'staff-cards-settings-form__input staff-cards-settings-form__input-gray',
        type: 'date',
        value: this.settings[prop.attr],
        oninput: m.withAttr('value', value => {
          this.settings[prop.attr] = value
        }),
      })
    ])
  }

  createNotExpireCheckbox(prop) {
    const value = this.settings[prop.attr]
    return m('label', { class: 'staff-cards-settings-form__check-box-block', style: 'padding: 10px 10px 0px' }, [
      m('input', {
        class: 'staff-cards-settings-form__check-box',
        type: 'checkbox',
        'data-value': value,
        checked: value,
        onclick: () => {
          this.settings[prop.attr] = !value
        }
      }),
      m('span', { class: 'staff-cards-settings-form__check-box-text' }, prop.label)
    ])
  }

  componentHeader() {
    return m('div', { class: 'staff-cards-settings-form__header' }, [
      m('h3', { class: 'staff-cards-settings-form__header-text' }, 'Настройки идентификатора')
    ])
  }

  addPrivilege(key) {
    const index = this.settings.ext_privileges.indexOf(key)
    if (index === -1) this.settings.ext_privileges.push(key)
    else this.settings.ext_privileges.splice(index, 1)
  }

  componentCheckBoxesBody() {
    return m('div', { class: 'staff-cards-settings-form__body-checkboxes' }, [
      m('label', { class: 'staff-cards-settings-form__label staff-cards-settings-form__label-header' }, 'Дополнительные привилегии'),
      m('div', { class: 'staff-cards-settings-form__all-checkboxes' }, [
        Object.keys(this.privileges).map(item => this.componentCheckBox(item))
      ])
    ])
  }

  componentCheckBox(key) {
    return m('label', { class: 'staff-cards-settings-form__check-box-block' }, [
      m('input', {
        class: 'staff-cards-settings-form__check-box',
        type: 'checkbox',
        'data-value': this.privileges[key].value,
        checked: this.privileges[key].state,
        onclick: () => {
          this.privileges[key].state = !this.privileges[key].state
          this.addPrivilege(key)
        }
      }),
      m('span', { class: 'staff-cards-settings-form__check-box-text' }, this.privileges[key].text)
    ])
  }

  componentCardBody() {
    const elements = [
      this.componentInput({ label: 'Уровень привелегий', attr: 'privilege' }),
      this.componentSelect({ label: 'Категория', attr: 'disposable' }),
      this.componentDate({ label: 'Действует с', attr: 'active_from', max: this.settings.active_to }),
      this.componentDate({ label: 'По', attr: 'active_to', min: this.settings.active_from }),
      this.componentInput({ label: 'Описание', attr: 'comment' }),
    ]

    if (this.format === 'card') {
      elements.push(this.componentCheckBoxesBody())
    } else {
      elements.push(this.createNotExpireCheckbox({ label: 'Не удалять по истечению срока', attr: 'no_expire_delete' }))
    }

    return m('div', { class: 'staff-cards-settings-form__body' }, elements)
  }

  componentButtonCloseForm() {
    return m('div', { class: 'staff-cards-settings-form__icon-close' }, [
      m('i', {
        class: 'staff-cards-settings-form__icon-close-i fas fa-times',
        onclick: () => this.hideCardForm()
      })
    ])
  }

  componentButtonAddCardAndSaveSettings() {
    return m('div', { class: 'staff-cards-settings-form__button-save' }, [
      m('p', {
        class: 'staff-cards-settings-form__button-save-btn',
        onclick: () => {
          this.pressButton(this.settings)
          this.hideCardForm()
        }
      }, this.type === 'edit' ? 'Изменить идентификатор' : 'Добавить идентификатор')
    ])
  }

  view() {
    return m('div', { class: 'staff-cards-settings-form', id: `${this.type}-form` }, [
      m('form', { class: 'staff-cards-settings-form__form' }, [
        this.componentButtonCloseForm(),
        this.componentHeader(),
        this.componentCardBody(),
        this.componentButtonAddCardAndSaveSettings()
      ])
    ])
  }
}
