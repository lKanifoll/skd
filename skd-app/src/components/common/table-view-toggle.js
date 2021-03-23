import m from 'mithril'

/**
 * Переключатель между табличным и карточным видом.
 * Принимает булево значение, true -выбран значок таблицы, false - карточный.
 * Имеет возможность запоминать выбор в сессии.
 * Можно получить последнее значение переключателя через статический метод getStorageValue
 * @class TableViewToggle
 * @alias TableViewToggle
 */
class TableViewToggle {
  /**
   * get TableViewToggle last value from session storage
   * @property {string} storageKey - ключ значения в sessionStorage
   * @return {Boolean}
   */
  static getStorageValue(storageKey) {
    return JSON.parse(sessionStorage.getItem(storageKey)) || false
  }

  /**
   * @type {object}
   * @property {object} model      - Экземпляр класса (или просто объект), из чьего свойства читается и куда записывается вводимое значение
   * @property {string} model_prop - Имя свойства model
   * @property {string} storageKey - Ключ в sessionStorage, по которому запоминается выбор. Если не указан, то не запоминает
   */
  constructor(vnode) {
    this.storageKey_ = vnode.attrs.storageKey
    this.model_ = vnode.attrs.model
    this.model_prop_ = vnode.attrs.model_prop

    if (this.storageKey_) {
      this.model_[this.model_prop_] = JSON.parse(sessionStorage.getItem(this.storageKey_)) || false
    }
  }

  view() {
    return m('.btn-group', [
      m('button.btn.btn-outline-secondary', {
        class: this.model_[this.model_prop_] ? '' : 'active',
        onclick: () => {
          this.model_[this.model_prop_] = false
          if (this.storageKey_) {
            sessionStorage.setItem(this.storageKey_, this.model_[this.model_prop_] || false)
          }
        },
      }, [
        m('i.fas.fa-th-large')
      ]),
      m('button.btn.btn-outline-secondary', {
        class: this.model_[this.model_prop_] ? 'active' : '',
        onclick: () => {
          this.model_[this.model_prop_] = true
          if (this.storageKey_) {
            sessionStorage.setItem(this.storageKey_, this.model_[this.model_prop_] || false)
          }
        },
      }, [
        m('i.fas.fa-th-list')
      ])
    ])
  }
}

export default TableViewToggle
