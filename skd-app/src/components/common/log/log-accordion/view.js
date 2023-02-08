/**
 * Common component LogAccordion
 * @module components/common/log/log-accordion/view
 * @see Log
 * @see LogView
 * @see BasicLogView
 */
import m from 'mithril'
import BasicLogView from '../basic-view'
import LogView from '../view'
import ExpandArrow from '../../graphic-elements/expand-arrow'

/**
 * Аккордеон лога событий. Mithril компонента, отображающая состояние экземпляра класса Log. Принимает состояние Log в качестве параметра. Использует Bootstrap collapse
 * @class LogAccordion
 * @extends BasicLogView
 * @alias LogAccordion
 * */
class LogAccordion extends BasicLogView {
  /**
   * @property {string} [name='Журнал'] - название аккордеона.
   * @property {Object} logState - состояние лога, экземпляр класса Log.
   * @property {boolean} [disabled=false] - сосотояние акордеона, можно ли его открывать или закрывать
   * @property {*} children - чайлды LogAccordion, отображаются в нижней части лога, над строкой с чекбоксом. Являются чайлдами mithril компоненты.
   */

  oninit(vnode) {
    this.state = vnode.attrs.logState
    this.name = vnode.attrs.name || 'Журнал'
    this.disabled = vnode.attrs.disabled || false
    this.headerMessage = null
  }

  onupdate(vnode) {
    const state = vnode.attrs.logState
    this.disabled = vnode.attrs.disabled

    if (!state.log_.length) {
      this.headerMessage = null
      return
    }

    const lastRow = state.log_[state.log_.length - 1]
    const lastMsg = lastRow.messages[lastRow.messages.length - 1]
    const isException = state.exceptionList_.some(exc => exc === lastMsg.type)

    if (isException || (lastMsg.type === 'success' && !this.headerMessage)) {
      this.headerMessage = lastMsg
      m.redraw()
    }
  }

  getHeaderStyle_() {
    const statistic = this.state.statistic
    if (statistic.error) return '.border-danger.text-danger'
    if (statistic.warning) return '.border-warning.text-warning'
    if (statistic.success) return '.border-success.text-success'
    return ''
  }

  view(vnode) {
    const state = this.state
    const disabled = this.disabled
    const statistic = state.statistic
    const id = state.id_
    const isExpanded = false

    return m(`#logAccordion${id}.shadow.mt-2`, { style: { borderRadius: '0.25rem' } }, [
      // header
      m(`.card${this.getHeaderStyle_()}`, [
        m(
          `#headingOne${id}.card-body.form-inline[data-toggle=${disabled ? null : 'collapse'}][data-target=#collapseLogAccordion${id}][aria-expanded=${disabled ? false : isExpanded}][aria-controls=collapseLogAccordion${id}]`,
          {
            onclick: e => {
              if (!disabled) { ExpandArrow.handleExpand(e) }
            },
            style: { cursor: 'pointer' },
          },
          [
            disabled ? null : m(ExpandArrow, { isExpanded }),
            this.name,
            statistic.info ? m('.text-dark.ml-2', [this.getIcon_('info'), `(${statistic.info})`]) : null,
            statistic.warning ? m('.text-warning.ml-2', [this.getIcon_('warning'), `(${statistic.warning})`]) : null,
            statistic.error ? m('.text-danger.ml-2', [this.getIcon_('error'), `(${statistic.error})`]) : null,
            statistic.success ? m('.text-success.ml-2', [this.getIcon_('success'), statistic.success > 1 ? `(${statistic.success})` : null]) : null,
            this.headerMessage && m('.ml-2', [
              this.headerMessage.group ? `${this.headerMessage.group}: ` : null,
              this.headerMessage.text
            ])
          ]
        ),
      ]),

      // body
      m(
        `#collapseLogAccordion${id}.collapse.card[aria-labelledby=headingOne][data-parent=#logAccordion${id}]`,
        m('.card-body', m(LogView, { logState: state, children: vnode.attrs.children }))
      ),
    ])
  }
}

export default LogAccordion
