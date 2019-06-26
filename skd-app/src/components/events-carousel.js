'use strict'
import m from 'mithril'
import genUuid from 'uuid/v1'
import ImageModel from '../models/image'
import NoPhotoImage from '../../images/no-photo.jpg'
import jquery from 'jquery'

export default class EventsCarousel {
  constructor() {
    this.uuid_ = genUuid()
    this.active_ = ''
  }

  oninit(vnode) {
    this.events_ = vnode.attrs.events || []
    if (this.events_.length) { this.active_ = this.events_[0].uuid }
    this.events_.forEach(event => event.image = NoPhotoImage)
    this.loadImages()
  }

  oncreate() {
    const element = document.getElementById(this.events_[0].uuid + '_0_item')
    if (element) { element.classList.add('active') }
    // jquery(`#${this.uuid_}`).carousel()
  }

  onupdate(vnode) {
    if (this.events_ !== vnode.attrs.events) {
      this.oninit(vnode)
    }
  }

  loadImages() {
    const promises = this.events_.map(event => {
      if (event.user_uuid) {
        return ImageModel.load(event.user_uuid).then(image => { return { image, event } })
      } else {
        return Promise.resolve()
      }
    })
    promises.forEach(promise => {
      promise.then(res => {
        if (res) {
          const img = new Image
          img.src = res.image.image_data
          img.onload = () => {
            const canvas = document.getElementById(`${res.event.uuid}_event_carousel_canvas`)
            if (!canvas) { return }
            const ctx = canvas.getContext('2d')
            ctx.drawImage(img, 0, 0, 320, 240)
            res.event.image = canvas.toDataURL()
            m.redraw()
          }
        }
      })
      .catch(_err => {})
    })
  }

  view() {
    return m(`#${this.uuid_}.carousel.slide`, { 'data-ride': 'carousel' }, [
      m('.carousel-inner', [
        this.events_.map((event, idx) => {
          return m(`.carousel-item#${event.uuid}_${idx}_item`, [ // { class: this.active_ === event.uuid ? 'active' : '' }
            m('img.d-block.w-100', { src: event.image }),
            m(`canvas#${event.uuid}_event_carousel_canvas`, { width: 320, height: 240, style: 'display: none' }),
          ])
        }),
        m('a.carousel-control-prev', { href: `#${this.uuid_}`, role: 'button', 'data-slide': 'prev' }, [
          m('span.carousel-control-prev-icon')
        ]),
        m('a.carousel-control-next', { href: `#${this.uuid_}`, role: 'button', 'data-slide': 'next' }, [
          m('span.carousel-control-next-icon')
        ])
      ])
    ])
  }
}
