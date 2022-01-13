import m from 'mithril'
import Localized from '../models/localiztion'

export default class LongList {
  constructor(vnode) {
    this.localized_ = new Localized()
    this.start_ = 0
    this.values_ = vnode.attrs.values
    this.filtered_ = this.values_
    this.search_ = false
    this.searchValue_ = ''
  }

  onupdate(vnode) {
    if (this.values_ !== vnode.attrs.values) {
      this.start_ = 0
      this.values_ = vnode.attrs.values
      this.filtered_ = this.values_
      this.search_ = false
      this.searchValue_ = ''
      m.redraw()
    }
  }

  newPosition(elem) {
    // const parentPaddingTop = Number.parseInt(window.getComputedStyle(elem.parentElement).paddingTop.replace('px', ''), 10)
    // const parentPaddingBottom = Number.parseInt(window.getComputedStyle(elem.parentElement).paddingBottom.replace('px', ''), 10)
    elem.parentElement.classList.add('showing')
    const elPosition = elem.getBoundingClientRect()
    elem.parentElement.classList.remove('showing')
    let toLeft, toRight = 0, toTop = 0, toBottom = 0

    toLeft = elem.parentElement.offsetWidth - 30 >= elem.offsetWidth ? 0 : elem.parentElement.offsetWidth - elem.offsetWidth - 30
    elem.style.cssText = 'left: 0px; top: 0px; right: 0px; bottom: 0px; width: calc(100% + 100px);'

    toLeft = elPosition.left > 50 ? 50 : elPosition.left - 10
    toRight = document.body.offsetWidth - elPosition.right > 50 ? 50 : document.body.offsetWidth - elPosition.right - 10
    let vertical = (elPosition.height - elem.parentElement.offsetHeight) / 2
    vertical = vertical > 100 ? 100 : vertical
    toBottom = vertical
    toTop = vertical

    if (toRight > toLeft) { toRight += toRight - toLeft }
    if (toRight < toLeft) { toLeft += toLeft - toRight }

    if (vertical > window.innerHeight - elPosition.top - elem.parentElement.offsetHeight) {
      toBottom = window.innerHeight - elPosition.top - elem.parentElement.offsetHeight
    }
    if (vertical > elPosition.top) {
      toTop = elPosition.top
    }
    if (toTop < toBottom) { toBottom += toBottom - toTop }
    if (toTop > toBottom) { toTop += toTop - toBottom }

    elem.parentElement.classList.add('show')
    elem.style.cssText = `left: ${-toLeft}px; top: ${-toTop}px; right: ${-toRight}px; bottom: ${-toBottom}px; width: auto;`
  }

  view() {
    const part = this.filtered_.slice(this.start_, this.start_ + 10)
    return m('ul.list-group.list-group-flush', [
      m('li.list-group-item', m('.input-group', [
        m('.input-group-prepend', m('span.input-group-text', m('i.fa.fa-search'))),
        m('input.form-control', {
          type: 'search',
          placeholder: this.localized_.globalLabelSearch,
          value: this.searchValue_,
          oninput: m.withAttr('value', value => {
            this.searchValue_ = value
            if (!value) {
              this.search_ = false
              this.filtered_ = this.values_
              return
            }

            this.search_ = true
            this.filtered_ = this.values_.filter(item => {
              const str = value.toLocaleLowerCase()
              if (item.toLocaleLowerCase().search(str) !== -1) {
                return true
              }
              return false
            })
            this.start_ = 0
          })
        })
      ])),
      m('li.list-group-item.p-0',
        m('button.btn.btn-block', {
          disabled: this.start_ === 0,
          onclick: () => { this.start_ -= 10 }
        }, m('i.fa.fa-chevron-up'))),
      part.map(value => m('li.list-group-item', {
        key: value,
        class: value.length > 53 ? 'info-oversize expans' : '',
        onclick: (e) => {
          let elem
          if (value.length > 53) {
            if (e.target.children[0] !== undefined) {
              elem = e.target.children[0]
            } else {
              elem = e.target
            }
            e.preventDefault()
          }
          if (elem.parentElement.className.includes('show')) {
            elem.style = 'left: 0; top: 0; right: 0; bottom: 0;'
            setTimeout(() => {
              elem.parentElement.classList.remove('show')
              elem.style = 'left: 0;'
            }, 1000)
          } else {
            this.newPosition(elem)
          }
          e.preventDefault()
        }
      }, value.length > 53 ? m('span', value) : value)),
      m('li.list-group-item.p-0',
        m('button.btn.btn-block', {
          disabled: (this.start_ + 10) >= this.filtered_.length,
          onclick: () => { this.start_ += 10 }
        }, m('i.fa.fa-chevron-down')))
    ])
  }
}
