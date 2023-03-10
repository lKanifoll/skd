/**
 * Common component LogView
 * @module components/common/log/view
 * @see LogView
 * @see BasicLogView
 */
import m from 'mithril'
import BasicLogView from './basic-view'
import ExpandArrow from '../graphic-elements/expand-arrow'

const PAGE_SIZE = 100

/**
 * Лог событий. Mithril компонента, отображающая состояние экземпляра класса Log. Принимает состояние Log в качестве параметра.
 * @class LogView
 * @extends BasicLogView
 * @alias LogView
 * */
class LogView extends BasicLogView {
  /**
   * @property {Object} logState - состояние лога, экземпляр класса Log
   * @property {*} children - чайлды LogView, отображаются в нижней части лога, над строкой с чекбоксом. Являются чайлдами mithril компоненты
   */

  oninit(vnode) {
    this.state = vnode.attrs.logState
    this.page = 0
    this.pageEnd = PAGE_SIZE
    this.shownLog = []
  }

  getRowAccordion_(row, rowNum) {
    const isExpanded = false
    const id = `${rowNum}${this.state._id}`
    const style = {
      display: 'flex',
      flexDirection: 'row',
      alignItems: 'center',
      cursor: 'pointer',
    }

    return m(`#rowAccordion${id}.accordion${row.styleClass}`, [

      m(`#heading${id}[data-toggle=collapse][data-target=#collapse${id}][aria-expanded=${isExpanded}][aria-controls=collapse${id}]`, {
        style,
        onclick: e => ExpandArrow.handleExpand(e),
        key: `logMessageRow${rowNum}`
      }, [
        m(ExpandArrow, { isExpanded }),
        this.getIcon_(row.type),
        m('', { style: { marginRight: '4px' } }, `(${row.messages.length})`),
        m('', `${row.group}`)
      ]),

      m(`#collapse${id}.collapse[aria-labelledby=heading${id}][data-parent=#rowAccordion${id}]`, row.messages.map((msg, msgNum) => {
        const bodyStyle = { paddingLeft: '24px' }
        let onclick = () => {}

        if (msg.options?.onclick) {
          bodyStyle.cursor = 'pointer'
          onclick = e => (msg.options.onclick)(e, rowNum, msgNum)
        }

        return m(`${msg.styleClass}`, {
          style: bodyStyle,
          onclick,
          key: `logRow${rowNum}-logMessage${msgNum}`
        }, `${msg.group}: ${msg.text}`)
      }))

    ])
  }

  createShowMoreBtn() {
    return this.state.log_.length <= PAGE_SIZE || this.state.log_.length === this.shownLog.length ? null
      : m('.row', m('a.link', {
        href: '#',
        onclick: e => { e.preventDefault(); this.showMoreItems() }
      }, 'Показать больше'))
  }

  showMoreItems() {
    this.page++
    this.pageEnd += PAGE_SIZE
    this.shownLog = this.shownLog.concat(this.state.log_.slice(this.page * PAGE_SIZE, this.pageEnd))
  }

  clearPages() {
    this.page = 0
    this.pageEnd = PAGE_SIZE
    this.shownLog = []
  }

  view(vnode) {
    const state = this.state
    if (state.log_.length <= 100) {
      this.shownLog = state.log_.slice(0)
    }

    return m('.d-flex.flex-column', {
      style: {
        height: '400px', overflowY: 'auto', margin: '0 4px 0 4px', overflowX: 'hidden'
      }
    }, [
      m('.flex-fill', [
        this.shownLog.map((row, rowNum) => {
          if (row.messages.length > 1) {
            return this.getRowAccordion_(row, rowNum)
          }

          const style = {
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            marginLeft: '20px'
          }
          const msg = row.messages[0]
          const msgNum = 0
          let onclick = () => {}

          if (msg.options?.onclick) {
            style.cursor = 'pointer'
            onclick = e => (msg.options.onclick)(e, rowNum, msgNum)
          }

          return m(`${row.styleClass}`, { style, onclick, key: `logMessageRow${rowNum}` }, [
            this.getIcon_(row.type),
            m('', `${row.group ? `${row.group}: ` : ''} ${msg.text}`)
          ])
        })
      ]),

      // footer
      this.createShowMoreBtn(),
      m('', [
        m('', vnode.attrs.children),
        m('.form-inline.mt-2', [
          // clear button
          m('.btn.btn-outline-secondary.mr-2', { type: 'button', onclick: () => { state.clear(); this.clearPages() } }, 'Очистить'),

          // checkbox
          state.pauseFunc_ && state.showExceptionCheckbox_
          && m('.custom-control.custom-checkbox.mr-2', [
            m('input.custom-control-input', {
              id: 'logExceptionPauseCheck',
              type: 'checkbox',
              onclick: () => { state.isExceptionPaused = !state.isExceptionPaused },
              checked: state.isExceptionPaused_,
            }),
            m('label.custom-control-label', {
              for: 'logExceptionPauseCheck'
            }, 'Останавливаться на исключениях')
          ]),
        ])
      ])
    ])
  }
}

export default LogView
