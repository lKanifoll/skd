'use strict'
import m from 'mithril'
import ImageModel from '../models/image'
import NoPhotoImage from '../../images/no-photo.jpg'
import AccessEventModel from '../models/access-event'

export default class EventCard {
  constructor(vnode) {
    this.event_ = vnode.attrs.event
    this.bgClass_ = vnode.attrs.theme === 'dark' ? 'bg-dark' : 'shadow'
    this.textClass_ = vnode.attrs.theme === 'dark' ? 'text-white' : ''
    this.onCloseCb_ = vnode.attrs.on_close_cb
    this.imageNode_ = null
  }

  oninit(vnode) {
    this.onImgLoaded_ = vnode.attrs.on_image_loaded || (() => {})
    this.event_ = vnode.attrs.event
    this.bgClass_ = vnode.attrs.theme === 'dark' ? 'bg-dark' : 'shadow'
    this.textClass_ = vnode.attrs.theme === 'dark' ? 'text-white' : ''
    this.onCloseCb_ = vnode.attrs.on_close_cb
    this.loadData()
  }

  onupdate(vnode) {
    this.bgClass_ = vnode.attrs.theme === 'dark' ? 'bg-dark' : 'shadow'
    this.textClass_ = vnode.attrs.theme === 'dark' ? 'text-white' : ''
    this.onCloseCb_ = vnode.attrs.on_close_cb
    if (vnode.attrs.event && this.event_ !== vnode.attrs.event) {
      this.event_ = vnode.attrs.event || this.event_
      this.loadData()
      m.redraw()
    }
  }

  setImage(image) {
    if (!image) {
      if (!this.event_ || this.event_.user_uuid) {
        this.imageNode_ = m('img.card-img', { src: NoPhotoImage, style: 'width: 320px; height: 240px' })
      } else {
        this.imageNode_ = null
      }
      m.redraw()
      return
    }

    const img = new Image()
    img.src = image.image_data
    img.onload = () => {
      const canvas = document.getElementById(this.event_.uuid + '_event_image_canvas')
      if (!canvas) { return }
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 0, 0, 320, 240)
      this.imageNode_ = m('img.card-img', { src: canvas.toDataURL(), style: 'width: 320px; height: 240px' })
      m.redraw()
    }
  }

  loadData() {
    if (!this.event_ || !this.event_.user_uuid) {
      if (this.event_ instanceof AccessEventModel) {
        this.imageNode_ = m('img.card-img', { src: NoPhotoImage, style: 'width: 320px; height: 240px' })
      } else {
        this.imageNode_ = null
      }
      return
    }

    ImageModel.load(this.event_.user_uuid)
      .then(image => { this.setImage(image); this.onImgLoaded_() })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login') }
        this.setImage()
      })
  }

  view() {
    if (!this.event_) { return m.fragment({ key: 'event_card_' + this.event_.uuid }) }

    return m('#event_card_' + this.event_.uuid, { key: 'event_card_' + this.event_.uuid }, [
      m(`canvas#${this.event_.uuid}_event_image_canvas`, { style: 'display: none;', width: 320, height: 240 }),
      m('.card.py-1', { class: this.bgClass_ }, [
        m('.d-flex.flex-row', [
          m(`.align-items-center.mx-1.my-2#${this.event_.uuid}_event_image_container`, this.imageNode_),
          m('.card-body.align-items-center', [
            m('h5.card-title.font-weight-bold', { class: this.event_.textClass_ }, this.event_.type.toLocaleUpperCase()),
            m('table.table.table-borderless.table-sm', { style: 'width: auto' }, [
              m('tbody', { class: this.textClass_ }, [
                Object.keys(this.event_.description_map).map(key => {
                  return m('tr', { key: 'event_card_' + this.event_.uuid + '_' + key }, [
                    m('td', m('strong', key)),
                    m('td', this.event_[this.event_.description_map[key]])
                  ])
                })
              ])
            ]) // talbe
          ]), // card-body
          this.onCloseCb_ ?
            m('.d-flex.align-items-end.justify-content-end', m('button.btn.btn-outline-dark.btn-sm.mr-1', {
              type: 'button',
              onclick: event => { event.stopPropagation(); this.onCloseCb_();  }
            }, m('i.far.fa-window-minimize'))) : null
        ]) // row
      ]) // card
    ])
  }
}
