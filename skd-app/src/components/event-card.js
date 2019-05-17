'use strict'
import m from 'mithril'
import ImageModel from '../models/image'

export default class EventCard {
  constructor(vnode) {
    this.event_ = vnode.attrs.event
    this.image_ = null
  }

  onupdate(vnode) {
    if (this.event_ !== vnode.attrs.event) {
      this.event_ = vnode.attrs.event || this.event_
      this.loadData()
    }
  }

  oncreate(vnode) {
    this.event_ = vnode.attrs.event || this.event_
    this.loadData()
  }

  loadData() {
    if (!this.event_.user_uuid) {
      return m.render(document.getElementById('event_image_container'), null)
    }

    ImageModel.load(this.event_.user_uuid)
      .then(image => {
        const element = document.getElementById('event_image_container')
        if (!element) { return }

        const img = new Image
        img.src = image.image_data
        img.onload = () => {
          const canvas = document.getElementById('event_image_canvas')
          const ctx = canvas.getContext('2d')
          ctx.drawImage(img, 0, 0, 320, 240)
          m.render(element, m('img.card-img', { src: canvas.toDataURL() }))
        }
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login') }
        if (err.status === 404) { return m.render(document.getElementById('event_image_container'), null) }
      })
  }

  view() {
    if (!this.event_) { return }

    return m('event_card', [
      m('canvas#event_image_canvas', { style: 'display: none;', width: 320, height: 240 }),
      m('.card.shadow', [
        m('.row.no-gutters', [
          m('.col-md-4#event_image_container'),
          m('.col-md-8', [
            m('.card-body', [
              m('h5.card-title', this.event_.type),
              m('p', 'Событие событие событие...')
            ])
          ])
        ])
      ])
    ])
  }
}
