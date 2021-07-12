import m from 'mithril'
import notification from '../../services/notification'

/**
 * Всплывающие сообщения. Добавлены в src/components/navigation.js, так что будут всплывать везде сами.
 * Это только вьюха, сам сервис нотификации расположен в src/services/notification.js
 *
 * @class ToastsMessages
 * @alias ToastsMessages
 */
class ToastsMessages {
  onToastHover(msg) {
    msg.isAutoRemove = false
    notification.clearRemoveTimer(msg.id)
  }

  onToastLeave(msg) {
    msg.isAutoRemove = true
    notification.addRemoveTimer(msg)
  }

  onBeforeRemove(vnode) {
    vnode.dom.classList.add('animate__fadeOutRight')
    return new Promise(resolve => {
      setTimeout(resolve, 1000)
    })
  }

  createToast(msg) {
    const styleClass = msg.style ? `.text-${msg.style}.border-${msg.style}` : ''

    return m(
      `.toast.show.animate__animated.animate__fadeInUp${styleClass}`,
      {
        key: `toast-message-${msg.id}`,
        onmouseenter: () => { this.onToastHover.bind(this)(msg) },
        onmouseleave: () => { this.onToastLeave.bind(this)(msg) },
        onbeforeremove: this.onBeforeRemove.bind(this)
      },
      [
        msg.header && m('.toast-header', [
          m('strong.mr-auto', msg.header),
          m(
            'button.ml-2.close',
            { onclick: () => { notification.closeMessage.bind(notification)(msg.id) } },
            m('i.fas.fa-times')
          )
        ]),

        msg.body && m(
          `.toast-body${styleClass}`,
          { style: { 'max-height': '120px', overflow: 'auto' } },
          msg.body
        ),
      ]
    )
  }

  view() {
    const messages = notification.messages
    if (!messages.length) return null

    return m(
      '.toasts-messages-component.animate__animated',
      { onbeforeremove: this.onBeforeRemove.bind(this) },
      [
        messages.map(msg => this.createToast(msg))
      ]
    )
  }
}

export default ToastsMessages
