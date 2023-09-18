import m from 'mithril'
import { DateTime } from 'luxon'
import Auth from '../../services/auth'

export default class StaffCardsSettingsForm {
  constructor(vnode) {
    this.createCard = vnode.attrs.on_add_new_card || (() => {})

    this.defaultCardSettings = {
      privilege: '1',
      disposable: 'false',
      format: 'card',
      comment: `Добавлена ${Auth.login} ${DateTime.local().toFormat('yyyy-LL-dd').split('-').reverse()
        .join('-')}`,
      active_from: DateTime.local().startOf('day').toFormat('yyyy-LL-dd'),
      active_to: DateTime.local().plus({ year: 5 }).toFormat('yyyy-LL-dd'),
      ext_privileges: []
    }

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

    this.cardSettings = {}
    this.saveSettings = false

    this.init()
  }

  init() {
    this.setDefaultCardSettings()
    if (this.getSessionStorage()) {
      this.cardSettings = this.getSessionStorage()
      this.setCheckBoxesCurrentSettings()
    }
  }

  setDefaultCardSettings() {
    this.cardSettings = { ...this.defaultCardSettings }
    this.cardSettings.ext_privileges = []
  }

  getSessionStorage() {
    return sessionStorage.getItem('skd_card_settings') ? JSON.parse(sessionStorage.getItem('skd_card_settings')) : null
  }

  setCheckBoxesCurrentSettings() {
    for (const key in this.privileges) {
      this.privileges[key].state = this.cardSettings.ext_privileges.includes(key)
    }
  }

  saveSessionStorageSettings() {
    sessionStorage.setItem('skd_card_settings', JSON.stringify(this.cardSettings))
  }

  closeCardForm() {
    if (this.getSessionStorage()) this.cardSettings = this.getSessionStorage()
    else this.setDefaultCardSettings()

    this.setCheckBoxesCurrentSettings()
    this.hideCardForm()
  }

  hideCardForm() {
    const el = document.querySelector('.staff-cards-settings-form')
    if (el) el.style.display = 'none'
  }

  componentInput(prop) {
    return m('div', { class: 'staff-cards-settings-form__box' }, [
      m('label', { class: 'staff-cards-settings-form__label' }, prop.label),
      m('input', {
        class: 'staff-cards-settings-form__input',
        autocomplete: 'off',
        value: this.cardSettings[prop.attr] || '',
        oninput: m.withAttr('value', value => {
          this.cardSettings[prop.attr] = value
        })
      })
    ])
  }

  componentSelect(prop) {
    let multiple = ''
    let single = ''
    // eslint-disable-next-line no-unused-expressions
    this.cardSettings[prop.attr] === 'false' ? multiple = 'selected' : single = 'selected'
    return m('div', { class: 'staff-cards-settings-form__box' }, [
      m('label', { class: 'staff-cards-settings-form__label' }, prop.label),
      m('i', { class: 'staff-cards-settings-form__icon-arrow fas fa-angle-down' }),
      m('select', {
        class: 'staff-cards-settings-form__input staff-cards-settings-form__select',
        oninput: m.withAttr('value', value => {
          this.cardSettings[prop.attr] = value
        }),
      }, [
        m('option', { value: 'false', selected: multiple }, 'Многоразовая'),
        m('option', { value: 'true', selected: single }, 'Разовая')
      ])
    ])
  }

  componentDate(prop) {
    return m('div', { class: 'staff-cards-settings-form__box' }, [
      m('label', { class: 'staff-cards-settings-form__label' }, prop.label),
      m('input', {
        class: 'staff-cards-settings-form__input staff-cards-settings-form__input-gray',
        type: 'date',
        value: this.cardSettings[prop.attr] || '',
        oninput: m.withAttr('value', value => {
          this.cardSettings[prop.attr] = value
        }),
      })
    ])
  }

  componentCheckBoxesBody() {
    return m('div', { class: 'staff-cards-settings-form__body-checkboxes' }, [
      m('label', { class: 'staff-cards-settings-form__label staff-cards-settings-form__label-header' }, 'Дополнительные привилегии'),
      m('div', { class: 'staff-cards-settings-form__all-checkboxes' }, [
        Object.keys(this.privileges).map(item => this.componentCheckBox(item))
      ])
    ])
  }

  addPrivilegie(key) {
    const index = this.cardSettings.ext_privileges.indexOf(key)
    if (index === -1) this.cardSettings.ext_privileges.push(key)
    else this.cardSettings.ext_privileges.splice(index, 1)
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
          this.addPrivilegie(key)
        }
      }),
      m('span', { class: 'staff-cards-settings-form__check-box-text' }, this.privileges[key].text)
    ])
  }

  componentCheckBoxSaveSettings() {
    return m('label', { class: 'staff-cards-settings-form__check-box-block', style: 'padding: 10px 10px 0px' }, [
      m('input', {
        class: 'staff-cards-settings-form__check-box',
        type: 'checkbox',
        'data-value': this.saveSettings,
        checked: this.saveSettings,
        onclick: () => {
          this.saveSettings = !this.saveSettings
        }
      }),
      m('span', { class: 'staff-cards-settings-form__check-box-text' }, 'Запомнить настройки для текущей сессии')
    ])
  }

  componentHeader() {
    return m('div', { class: 'staff-cards-settings-form__header' }, [
      m('h3', { class: 'staff-cards-settings-form__header-text' }, 'Настройки карты')
    ])
  }

  componentCardBody() {
    return m('div', { class: 'staff-cards-settings-form__body' }, [
      this.componentInput({ label: 'Уровень привелегий', attr: 'privilege' }),
      this.componentSelect({ label: 'Тип карты', attr: 'disposable' }),
      this.componentDate({ label: 'Действует с', attr: 'active_from' }),
      this.componentDate({ label: 'По', attr: 'active_to' }),
      this.componentInput({ label: 'Описание', attr: 'comment' }),
      this.componentCheckBoxesBody(),
      this.componentCheckBoxSaveSettings()
    ])
  }

  componentButtonCloseForm() {
    return m('div', { class: 'staff-cards-settings-form__icon-close' }, [
      m('i', {
        class: 'staff-cards-settings-form__icon-close-i fas fa-times',
        onclick: () => this.closeCardForm()
      })
    ])
  }

  componentButtonAddCardAndSaveSettings() {
    return m('div', { class: 'staff-cards-settings-form__button-save' }, [
      m('p', {
        class: 'staff-cards-settings-form__button-save-btn',
        onclick: () => {
          this.createCard(this.cardSettings) // Вызов создания карты в staff-cards-select.js -> this.onAddCard(cardSettings)
          if (this.saveSettings) this.saveSessionStorageSettings()
          this.closeCardForm()
        }
      }, 'Добавить карту')
    ])
  }

  view() {
    return m('div', { class: 'staff-cards-settings-form' }, [
      m('form', { class: 'staff-cards-settings-form__form' }, [
        this.componentButtonCloseForm(),
        this.componentHeader(),
        this.componentCardBody(),
        this.componentButtonAddCardAndSaveSettings()
      ])
    ])
  }
}
