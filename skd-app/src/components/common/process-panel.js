/**
 * Common component ProcessPanel
 * @module components/common/process-panel
 * @see ProcessPanel
 */
import m from 'mithril'

/**
 * Mithril компонент отображающий кнопки запуска, паузы, стопа процесса и прогресс бар.
 * @class ProcessPanel
 * @alias ProcessPanel
 * */
class ProcessPanel {
  /**
   * @property {string} name - название компонента, отображается в интерфейсе панели.
   * @property {number} progress - текущий процент прогресс.
   * @property {boolean} disabled - задизейблить все кнопки.
   * @property {boolean} [isStarted] -	начался ли процесс. Если поставлен на паузу, то все равно true. Нужен в тех случаях, когда на состояние процесса можно повлиять извне.
   * @property {boolean} [isStopped] - остановлен ли процесс. Нужен в тех случаях, когда на состояние процесса можно повлиять извне.
   * @property {boolean} [isPaused] - поставлен ли процесс на паузу. Нужен в тех случаях, когда на состояние процесса можно повлиять извне.
   * @property {function} startCb - функция старта процесса.
   * @property {function} pauseCb - функция паузы процесса.
   * @property {function} stopCb - функция остановки процесса.
   */
  constructor() {
    this.isStarted_ = false
    this.isPaused_ = false
    this.isStopped_ = false
  }

  oninit(vnode) {
    this.startCb_ = vnode.attrs.startCb
    this.pauseCb_ = vnode.attrs.pauseCb
    this.stopCb_ = vnode.attrs.stopCb
  }

  start_() {
    this.isStarted_ = true
    this.isPaused_ = false
    this.isStopped_ = false;
    (this.startCb_)()
  }

  pause_() {
    this.isPaused_ = true;
    (this.pauseCb_)()
  }

  stop_() {
    this.isStopped_ = true
    this.isStarted_ = false
    this.isPaused_ = false;
    (this.stopCb_)()
  }

  getProgressBar_(progress) {
    return m('.progress', [
      m('.progress-bar.progress-bar-striped', {
        role: 'progressbar',
        style: `width: ${progress}%`,
        class: progress >= 100 ? 'bg-success' : 'progress-bar-animated'
      }, `${progress}%`),
    ])
  }

  isPlayButton_(progress, isPaused) {
    return isPaused || !progress
  }

  isBoolean_(x) {
    return typeof x === 'boolean'
  }

  view(vnode) {
    const name = vnode.attrs.name
    const progress = vnode.attrs.progress
    const disabled = vnode.attrs.disabled
    const isStarted = this.isBoolean_(vnode.attrs.isStarted) ? vnode.attrs.isStarted : this.isStarted_
    const isPaused = this.isBoolean_(vnode.attrs.isPaused) ? vnode.attrs.isPaused : this.isPaused_
    const isStopped = this.isBoolean_(vnode.attrs.isStopped) ? vnode.attrs.isStopped : this.isStopped_

    return m('', [
      m(
        '.process-panel.form-inline.align-items-baseline',
        [
          // start process button
          m(
            '.animation-wrapper',
            {	style: {	display: `${(!progress && name) ? 'inline' : 'none'}`	}	},
            [
              m('button.btn.btn-outline-dark', {
                type: 'submit',
                onclick: e => this.start_(),
                disabled: disabled || isStarted || isPaused || progress === 100,
              }, name)
            ]
          ),
          m(
            '.animation-wrapper',
            {	style: {display: `${(!progress && name) ? 'none' : 'inline'}`}	},
            [
              // pause/play button
              m('button.btn.btn-outline-dark.mr-2', {
                type: 'button',
                onclick: () => this.isPlayButton_(progress, isPaused) ? this.start_() : this.pause_(),
                disabled: disabled || progress === 100
              }, this.isPlayButton_(progress, isPaused) ? m('i.fa.fa-play') : m('i.fa.fa-pause')),

              // stop button
              m('button.btn.btn-outline-danger', {
                type: 'button',
                onclick: () => this.stop_(),
                disabled: disabled || !progress || isStopped || progress === 100,
              }, m('i.fa.fa-stop')),
            ]
          ),

          // progress bar
          progress !== undefined && m('.ml-3', {style: {flex: '1 1 auto'}}, [
            this.getProgressBar_(progress),
          ]),
        ]
      ),

      vnode.attrs.children && m('.mt-2', vnode.attrs.children)

    ])
    // ])
  }
}

export default ProcessPanel
