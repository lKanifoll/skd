'use strict'
import m from 'mithril'
import genUuid from 'uuid/v1'
import Glide from '@glidejs/glide'
import EventCard from './event-card'

export default class EventsCarousel {
  constructor() {
    this.uuid_ = genUuid()
    this.glide_ = null
  }

  oninit(vnode) {
    this.events_ = vnode.attrs.events || []
  }

  oncreate() {
    this.glide_ = new Glide('.glide', { autoplay: 3000, type: 'carousel', focusAt: 0 })

    this.events_.forEach(event => {
      const element = document.getElementById(event.uuid + '_slide')
      if (!element) { return }

      m.mount(element, { view: () => m(EventCard, { event, theme: 'dark', on_image_loaded: () => { this.glide_.update() } }) })
    })

    this.glide_.mount()
  }

  onupdate(vnode) {
    if (vnode.attrs.events && this.events_ !== vnode.attrs.events) {
      this.glide_.destroy()
      this.oninit(vnode)
      this.oncreate(vnode)
    }
  }

  view() {
    return m('.glide#' + this.uuid_, [
      m('.glide__track.shadow', { 'data-glide-el': 'track' }, [
        m('ul.glide__slides.mt-3', [
          this.events_.map(event => {
            return m('li.glide__slide#' + event.uuid + '_slide')
          })
        ])
      ]),

      m('.glide__arrows', { 'data-glide-el': 'controls' }, [
        m('button.glide__arrow.glide__arrow--left', { 'data-glide-dir': '<' }, m('i.fa.fa-chevron-left')),
        m('button.glide__arrow.glide__arrow--right', { 'data-glide-dir': '>' }, m('i.fa.fa-chevron-right'))
      ]),

      m('.glide__bullets', { 'data-glide-el': 'controls[nav]'}, [
        this.events_.map((_, idx) => {
          return m('button.glide__bullet', { 'data-glide-dir': `=${idx}` })
        })
      ])
    ]) // glide
  }
}
