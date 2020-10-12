'use strict'
import m from 'mithril'
import modelAlertSound from '../models/alert-sound'

export default class soundAlert {
    constructor() {
        this.soundModel_ = new modelAlertSound()
        this.process_ = 'pause'
        this.process_bool = false
        this.soundComponent_
        this.onPlay_cb_ = () => {}
    }
    
	oninit(vnode) {
        this.soundModel_.soundSource = vnode.attrs.source || ''
        this.soundModel_.alertType = vnode.attrs.alertType || ''
        this.onPlay_cb_ = vnode.attrs.on_play_cb || (() => {})
        this.soundComponent_ = this.createAudio()
    }
    
    oncreate(vnode) {
        this.soundModel_.soundSource = vnode.attrs.source || ''
        this.soundModel_.alertType = vnode.attrs.alertType || ''
    }

    onupdate(vnode) {
        if (vnode.attrs.alertType && this.soundModel_.alertType !== vnode.attrs.alertType) {
            let playPromise
            this.soundModel_.alertType = vnode.attrs.alertType
            playPromise = document.getElementById('soundAlertID').src = this.soundModel_.soundSource
        }
        if (this.process_ !== vnode.attrs.process && vnode.attrs.process == 'pause') {
            let playPromise = document.getElementById('soundAlertID').pause()
            if (playPromise !== undefined) {
                playPromise.then(()=>{
                })
            }
            this.process_ = vnode.attrs.process
            this.process_bool = false
            m.redraw()
        }
        if (this.process_ !== vnode.attrs.process && vnode.attrs.process == 'play') {
            let playPromise = document.getElementById('soundAlertID').play()
            if (playPromise !== undefined) {
                playPromise.then(()=>{
                })
            }
            this.process_ = vnode.attrs.process
            this.process_bool = true
            m.redraw()
        }
    }

    createAudio() {
        return m('audio', {
            id: 'soundAlertID',
            src: this.soundModel_.soundSource,
            loop: true,
            muted: this.soundModel_.mute
        })
    }
    
    view() {
        return m('div', {class: (this.process_bool || this.soundModel_.mute) ? this.process_bool ? 'alert alert-danger' : 'alert alert-warning' : ''}, 
        [this.soundComponent_, m('.row.justify-content-center.align-items-center', 
            this.soundModel_.mute ? [
                m('.col-auto', 'Звуковое оповещение отключено'),
                m('.col-auto', m('button.btn.btn-warning', {
                    onclick: (event) => {
                        this.soundModel_.mute = !this.soundModel_.mute
                        document.getElementById('soundAlertID').muted = this.soundModel_.mute
                        event.stopPropagation()
                    }
                }, [m('i.fas fa-volume-up'), ' Включить звук']))
                ] : '',
            this.process_bool ? m('.row.justify-content-center.align-items-center',[
                m('.col-auto', 'Остановить звуковое оповещение'),
                m('.col-auto', m('button.btn.btn-danger', {
                onclick: (event) => {
                        document.getElementById('soundAlertID').pause()
                        this.process_bool = false
                        this.process_ = 'pause'
                        this.onPlay_cb_(this.process_bool)
                        event.stopPropagation()
                    }
                }, m('i.fas fa-volume-mute')))
            ]) : '',
        )])
    }
}