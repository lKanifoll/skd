/**
 * Common component LogView
 * @module components/common/log/view
 * @see LogView
 * @see BasicLogView
 */
import m from 'mithril'
import BasicLogView from './basic-view'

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
  constructor() {
    super();
  }

  oninit(vnode) {
    this.state = vnode.attrs.logState
  }

  getRowAccordion_(row, rowNum) {
    let isExpanded = false
    const id = `${rowNum}${this.state._id}`
    const style = { display: 'flex', flexDirection: 'row', alignItems: 'center', cursor: 'pointer' }

    return m(`#rowAccordion${id}.accordion${row.styleClass}`, [

      m(
        `#heading${id}[data-toggle=collapse][data-target=#collapse${id}][aria-expanded=${isExpanded}][aria-controls=collapse${id}]`,
        { style, onclick: e => { this.handleExpand_(e) }, key: `logMessageRow${rowNum}` },
        [
          this.getCaret_(isExpanded),
          this.getIcon_(row.type),
          m('', { style: { marginRight: '4px' } }, `(${row.messages.length})`),
          m('',`${row.group}`)
        ]
      ),

      m(
        `#collapse${id}.collapse[aria-labelledby=heading${id}][data-parent=#rowAccordion${id}]`,
        row.messages.map((msg, msgNum) => {
          const style = { paddingLeft: '24px' }
          let onclick = e => {}

          if(msg.options?.onclick) {
            style.cursor = 'pointer'
            onclick = e => (msg.options.onclick)(e, rowNum, msgNum)
          }

          return m(
            `${msg.styleClass}`,
            { style, onclick, key: `logRow${rowNum}-logMessage${msgNum}` },
            `${msg.group}: ${msg.text}`
          )
        })
      )

    ])
  }

  view(vnode) {
    const state = this.state

    return 	m('.d-flex.flex-column', { style: { height: '400px', overflowY: 'auto', margin: '0 4px 0 4px' } }, [
      m('.flex-fill', [
        state.log_.map((row, rowNum) => {

          if(row.messages.length > 1) {
            return this.getRowAccordion_(row, rowNum)
          } else {
            const style = { display: 'flex', flexDirection: 'row', alignItems: 'center', marginLeft: '20px' }
            const msg = row.messages[0]
            const msgNum = 0
            let onclick = e => {}

            if (msg.options?.onclick) {
              style.cursor = 'pointer'
              onclick = e => (msg.options.onclick)(e, rowNum, msgNum)
            }

            return m(
              `${row.styleClass}`,
              {	style, onclick, key: `logMessageRow${rowNum}` },
              [
                this.getIcon_(row.type),
                m(
                  '',
                  `${row.group ? row.group + ': ' : ''} ${msg.text}`
                )
              ]
            )
          }

        })
      ]),

      //footer
      m('', [
        m('', vnode.attrs.children),
        m('.form-inline.mt-2', [
          //clear button
          m('.btn.btn-light.mr-2', { type: 'button', onclick: e => state.clear() }, 'Очистить'),

          //checkbox
          state.pauseFunc_ && state.showExceptionCheckbox_ &&
					m('.custom-control.custom-checkbox.mr-2', [
					  m('input.custom-control-input', {
					    id: "logExceptionPauseCheck",
					    type: 'checkbox',
					    onclick: e => { state.isExceptionPaused = !state.isExceptionPaused },
					    checked: state.isExceptionPaused_,
					    // disabled: this.isProcessActive_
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