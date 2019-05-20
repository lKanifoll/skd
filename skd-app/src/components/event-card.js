'use strict'
import m from 'mithril'
import ImageModel from '../models/image'
import NoPhotoImage from '../../images/no-photo.jpg'

const key = ['Время', 'Объект действия', 'Кто совершил']
const value = ['time_string', 'href', 'author_link']

// const fields = {
//   'Время': 'time_string',
//   'Дата': 'date_string',
//   'Объект действия': 'href',
//   'Кто совершил': 'author_link'
// }

export default class EventCard {
  constructor(vnode) {
    this.event_ = vnode.attrs.event
    this.image_ = null
  }

  onupdate(vnode) {
    if (this.event_ !== vnode.attrs.event) {
      this.event_ = vnode.attrs.event || this.event_
      this.loadData()
      m.redraw()
    }
  }

  oncreate(vnode) {
    this.event_ = vnode.attrs.event || this.event_
    this.loadData()
  }

  setImage(image) {
    const element = document.getElementById('event_image_container')
    if (!element) { return }

    if (!image) {
      m.render(element, m('img.card-img', { src: NoPhotoImage }))
      return
    }

    const img = new Image
    img.src = image.image_data
    img.onload = () => {
      const canvas = document.getElementById('event_image_canvas')
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 0, 0, 320, 240)
      m.render(element, m('img.card-img', { src: canvas.toDataURL() }))
    }
  }

  loadData() {
    if (!this.event_.user_uuid) {
      return m.render(document.getElementById('event_image_container'), null)
    }

    ImageModel.load(this.event_.user_uuid)
      .then(image => this.setImage(image))
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login') }
        this.setImage()
      })
  }

  view() {
    if (!this.event_) { return }

    return m('event_card', [
      m('canvas#event_image_canvas', { style: 'display: none;', width: 320, height: 240 }),
      m('.card.shadow', [
        m('.row.no-gutters.d-flex.align-items-center', { style: 'height: 240' } , [
          m('.col-auto.mx-1#event_image_container'),
          m('.col-auto', [
            m('.card-body', [
              m('h5.card-title.font-weight-bold', { class: this.event_.textClass_ }, this.event_.type.toLocaleUpperCase()),
              m('table.table.table-borderless', [
                m('tbody', [
                  Object.keys(this.event_.description_map).map(key => {
                    return m('tr', [
                      m('th', { scope: 'row' }, key),
                      m('td', this.event_[this.event_.description_map[key]])
                    ])
                  })
                ])
              ]) // talbe
            ]) // card-body
          ])
        ])
      ]) // card
    ])
  }
}
