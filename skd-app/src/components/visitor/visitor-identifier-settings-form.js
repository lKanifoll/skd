import m from 'mithril'
import { DateTime } from 'luxon'
import Auth from '../../services/auth'

export default class VisitorsIdentifierSettingsForm {
  constructor(vnode) {
    this.createCode = vnode.attrs.on_create_code || (() => {})

    this.defaultIdentifierSettings = {
      privilege: '1',
      disposable: 'false',
      comment: `Добавлена ${Auth.login} ${DateTime.local().toFormat('yyyy-LL-dd').split('-').reverse()
        .join('-')}`,
      active_from: DateTime.local().startOf('day').toFormat('yyyy-LL-dd'),
      active_to: DateTime.local().endOf('day').plus({ year: 5 }).toFormat('yyyy-LL-dd'),
      no_expire_delete: false
    }

    this.identifierSettings = {}

    this.init()
  }

  init() {
    this.identifierSettings = { ...this.defaultIdentifierSettings }
  }

  onupdate(vnode) {
    this.format = vnode.attrs.format || 'card'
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
        value: this.identifierSettings[prop.attr] || '',
        oninput: m.withAttr('value', value => {
          this.identifierSettings[prop.attr] = value
        })
      })
    ])
  }

  componentSelect(prop) {
    let multiple = ''
    let single = ''
    // eslint-disable-next-line no-unused-expressions
    this.identifierSettings[prop.attr] === 'false' ? multiple = 'selected' : single = 'selected'
    return m('div', { class: 'staff-cards-settings-form__box' }, [
      m('label', { class: 'staff-cards-settings-form__label' }, prop.label),
      m('i', { class: 'staff-cards-settings-form__icon-arrow fas fa-angle-down' }),
      m('select', {
        class: 'staff-cards-settings-form__input staff-cards-settings-form__select',
        oninput: m.withAttr('value', value => {
          this.identifierSettings[prop.attr] = value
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
        value: this.identifierSettings[prop.attr] || '',
        oninput: m.withAttr('value', value => {
          this.identifierSettings[prop.attr] = value
        }),
      })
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
          // this.addPrivilegie(key)
        }
      }),
      m('span', { class: 'staff-cards-settings-form__check-box-text' }, this.privileges[key].text)
    ])
  }

  createNotExpireCheckbox(prop) {
    const value = this.identifierSettings[prop.attr]
    return m('label', { class: 'staff-cards-settings-form__check-box-block', style: 'padding: 10px 10px 0px' }, [
      m('input', {
        class: 'staff-cards-settings-form__check-box',
        type: 'checkbox',
        'data-value': value,
        checked: value,
        onclick: () => {
          this.identifierSettings[prop.attr] = !value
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

  componentCardBody() {
    return m('div', { class: 'staff-cards-settings-form__body' }, [
      this.componentInput({ label: 'Уровень привелегий', attr: 'privilege' }),
      this.componentSelect({ label: 'Тип идентификатора', attr: 'disposable' }),
      this.componentDate({ label: 'Действует с', attr: 'active_from' }),
      this.componentDate({ label: 'До', attr: 'active_to' }),
      this.componentInput({ label: 'Описание', attr: 'comment' }),
      this.createNotExpireCheckbox({ label: 'Не удалять по истечению срока', attr: 'no_expire_delete' }),
    ])
  }

  componentButtonCloseForm() {
    return m('div', { class: 'staff-cards-settings-form__icon-close' }, [
      m('i', {
        class: 'staff-cards-settings-form__icon-close-i fas fa-times',
        onclick: () => this.hideCardForm()()
      })
    ])
  }

  componentButtonAddCardAndSaveSettings() {
    return m('div', { class: 'staff-cards-settings-form__button-save' }, [
      m('p', {
        class: 'staff-cards-settings-form__button-save-btn',
        onclick: () => {
          this.createCode(this.identifierSettings) // Вызов создания карты в staff-cards-select.js -> this.onAddCard(identifierSettings)
          this.hideCardForm()
        }
      }, 'Добавить идентификатор')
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
