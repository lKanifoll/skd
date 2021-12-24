import m from 'mithril'
import DeviceModel from '../models/device'
import Localized from '../models/localiztion'

export default class FailureCard {
  constructor() {
    this.localized_ = new Localized()
    this.failureDevs_ = []
    this.failure_max_list_ = 8
    this.failure_shift_ = 0
    this.failure_shift_uno_ = 0
    this.failure_shift_max_ = 0
    this.failure_height_max_ = 0 //! check use

    this.show_cntrl_btn_ = false

    this.onWindowsResizeFunc_ = () => {}
  }

  oninit() {
    this.show_cntrl_btn_ = this.detectTabPC()
  }

  oncreate() {
    DeviceModel.loadAllErrors()
      .then(devices => {
        const failureDevs = []
        devices.forEach(device => {
          if (device.has_error || !device.has_link || device.body_opened) {
            failureDevs.push(device)
          }
        })
        this.failureDevs_ = failureDevs.reverse()
      })
      .then(() => {
        this.onWindowsResize()
        this.onWindowsResizeFunc_ = this.onWindowsResize.bind(this)
        window.addEventListener('resize', this.onWindowsResizeFunc_)
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `${this.localized_.statusErrorLoadData}: ${err.message}`
      })
  }

  onupdate() {
    const itemElem = document.querySelector('#failure_card li.fail-item')
    if (itemElem && this.failure_shift_uno_ !== itemElem.offsetHeight) {
      this.onWindowsResize()
    }
  }

  onremove() {
    window.removeEventListener('resize', this.onWindowsResizeFunc_)
    window.removeEventListener('DOMMouseScroll', this.preventDefault, false)
    window.removeEventListener('onwheel' in document.createElement('div') ? 'wheel' : 'mousewheel', this.preventDefault, { passive: false })
  }

  preventDefault(e) {
    e.preventDefault()
  }

  checkValShifth() {
    this.failure_shift_ = this.failure_shift_ > 0 ? 0 : this.failure_shift_
    this.failure_shift_ = this.failure_shift_ < this.failure_shift_max_ * -1 ? this.failure_shift_max_ * -1 : this.failure_shift_
    m.redraw()
  }

  detectTabPC() {
    const toMatch = [
      /Android/i,
      /webOS/i,
      /iPhone/i,
      /iPad/i,
      /iPod/i,
      /BlackBerry/i,
      /Windows Phone/i
    ]

    return toMatch.some((toMatchItem) => navigator.userAgent.match(toMatchItem))
  }

  onWindowsResize() {
    let shift_max_ = 0
    for (const li of document.querySelectorAll('#failure_card li').values()) {
      shift_max_ += li.offsetHeight
    }

    const itemLi = document.querySelector('#failure_card li.fail-item')
    const countItemLi = document.querySelectorAll('#failure_card li.fail-item').length
    if (itemLi) {
      this.failure_max_list_ = countItemLi > this.failure_max_list_ ? this.failure_max_list_ : countItemLi
      this.failure_shift_uno_ = itemLi.offsetHeight
      this.failure_height_max_ = this.failure_shift_uno_ * this.failure_max_list_ + 33
      this.failure_height_max_ = this.failure_height_max_ < 298 ? this.failure_height_max_ : 298
      shift_max_ -= (this.failure_height_max_)
    }

    if (this.failure_shift_max_ !== shift_max_) {
      document.getElementById('failure_card').style.height = `${this.failure_shift_uno_ * this.failure_max_list_ + 32}px`
      this.failure_shift_max_ = shift_max_
      this.checkValShifth()
    }
  }

  view() {
    return this.failureDevs_.length ? m('.col.pb-3', m('.card.shadow.home-page-widget', [
      m('.card-header', m('h4', this.localized_.failureHeader)),
      m('.card-body', [
        this.show_cntrl_btn_ ? m(`button.btn.btn-outline-dark.btn-block.mb-1${this.failure_shift_ === 0 ? '.disabled' : ''}`, {
          disable: this.failure_shift_ === 0,
          type: 'button',
          onclick: (e) => {
            this.failure_shift_ += this.failure_shift_uno_ * 2
            this.checkValShifth()
            this.preventDefault(e)
          }
        }, m('i.fas fa-angle-up')) : null,
        m('ul#failure_card.list-group.list-group-flush.event-list-group', {
          style: `height: ${this.failure_height_max_}px`,
          onmouseenter: () => {
            window.addEventListener('DOMMouseScroll', this.preventDefault, false)
            window.addEventListener('onwheel' in document.createElement('div') ? 'wheel' : 'mousewheel', this.preventDefault, { passive: false })
          },
          onmouseleave: () => {
            window.removeEventListener('DOMMouseScroll', this.preventDefault, false)
            window.removeEventListener('onwheel' in document.createElement('div') ? 'wheel' : 'mousewheel', this.preventDefault, { passive: false })
          },
          onwheel: (e) => {
            if (e.deltaY > 0) {
              this.failure_shift_ -= this.failure_shift_uno_ * 2
            } else {
              this.failure_shift_ += this.failure_shift_uno_ * 2
            }
            this.checkValShifth()
          },
        }, [
          m('li.list-group-item.event-item-title', m('.form-row', [
            m('.col-1', m('strong', '#')),
            m('.col', m('strong', this.localized_.failureDeviceLabel)),
            m('div', {
              style: 'min-width: 5rem',
              class: this.fullwidth_ ? 'col-2 col-sm-3 col-md-2 text-center' : 'col-2 col-sm-3 col-md-2 col-xl-1 text-center',
            }, m('strong', this.localized_.failureDeviceStatus))
          ])),
          this.failureDevs_.map((device, idx) => m('li.list-group-item.fail-item.py-1', { style: `position: relative; top: ${this.failure_shift_}px; transition-propert: top; transition-duration: .3s;` }, m('.form-row.align-items-center', [
            m('.col-1', m('strong', this.failureDevs_.length - idx)),
            m('.col', m('a', { href: '/skd/device_list', oncreate: m.route.link }, device.name)),
            m('div', {
              class: this.fullwidth_ ? 'col-2 col-sm-3 col-md-2 text-center' : 'col-2 col-sm-3 col-md-2 col-xl-1 text-center'
            }, [
              device.has_error ? m('i.fas.fa-circle.text-danger.mx-2') : null,
              !device.has_link ? m('i.fas.fa-network-wired.text-danger.mx-2') : null,
              device.body_opened ? m('i.fas.fa-lock-open.text-danger.mx-2') : null
            ])
          ])))
        ]),
        this.show_cntrl_btn_ ? m(`button.btn.btn-outline-dark.btn-block${this.failure_shift_ === -this.failure_shift_max_ ? '.disabled' : ''}`, {
          disable: this.failure_shift_ === -this.failure_shift_max_,
          type: 'button',
          onclick: (e) => {
            this.failure_shift_ -= this.failure_shift_uno_ * 2
            this.checkValShifth()
            this.preventDefault(e)
          }
        }, m('i.fas fa-angle-down')) : null
      ]) // card-body
    ])) : ''
  }
}
