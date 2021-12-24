import m from 'mithril'
import { v1 as genUuid } from 'uuid'
import BasicControl from './basic-control'

export default class FileInput extends BasicControl {
  constructor() {
    super()
    this.id_ = genUuid()
  }

  onChange(event) {
    this.opt_.model[this.opt_.model_prop] = event.target.files.length ? event.target.files[0] : null
    if (this.opt_.on_change) { this.opt_.on_change() }

    // enable upload the same file multiple times
    if (this.opt_.uploadSameFile) {
      document.getElementById(`file_input_${this.id_}`).value = null
    }
  }

  inputView() {
    const file = this.opt_.model[this.opt_.model_prop]
    const fileName = file ? file.name : ''

    return [
      m('.input-group-prepend', m('span.input-group-text', this.opt_.name)),

      m('.custom-file', [
        m(`input.custom-file-input#file_input_${this.id_}`, {
          type: 'file',
          id: `file_input_${this.id_}`,
          disabled: this.opt_.disabled,
          onchange: this.onChange.bind(this),
          placeholder: this.opt_.placeholder || ''
        }),
        m('label.custom-file-label', {
          for: `file_input_${this.id_}`,
          'data-browse': this.localized_.controlUploadFileLabel
        }, fileName || this.localized_.controlUploadFilePlaceholder)
      ])
    ]
  }
}
