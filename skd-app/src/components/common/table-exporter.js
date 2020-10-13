/**
 * Common component TableExporter
 * @module components/common/table-exporter
 * @see TableExporter
 */
'use strict'
import m from 'mithril'
import Status from '../status'
import {DateTime} from "luxon";

/**
 * Mithril компонент для формирования и экспорта json и csv файлов. Метод triggerDownloadFile может использоваться отдельно.
 * @class TableExporter
 * @alias TableExporter
 * */
class TableExporter {
	/**
	 * @property {string} name - название компонента, отображается в интерфейсе экспорта.
	 * @property {array} rows - массив строк.
	 * @property {string[]} keys - массив названий колонок, которые нужно экспортировать.
	 * @property {string} [format=JSON] - формат данных, установленный по умолчанию в селекте.
	 * @property {string} [delimeter=;] - разделитель для CSV формата.
	 * @property {string} [fileName=error_export] - имя файла.
	 * */
	constructor(){
		this.writeHeader_ = true
		this.exporting_ = false
		this.status_ = new Status()
	}

	/** Метод инициализирует загрузку файла. Может использоваться независимо от класса.
	 * @param {Blob} file - Blob файл.
	 * @param {string} fileName - имя файла.
	 * @param {string} extension - расширение файла. Указывать без точки в начале.
	 * */
	triggerDownloadFile(file, fileName, extension) {
		const url = window.URL.createObjectURL(file)
		const link = document.createElement('a')

		link.href = url
		link.download = fileName + DateTime.local().toFormat('dd.MM.yyyy__HH:mm') + '.' + extension

		document.body.append(link)
		link.click()

		//TODO setImmediate Non-standard
		window.setImmediate(() => {
			document.body.removeChild(link)
			window.URL.revokeObjectURL(url)
		})
	}

	oninit(vnode){
		this.name_ = vnode.attrs.name
		this.rows_ = vnode.attrs.rows
		this.fileName_ = vnode.attrs.fileName || 'error_export'
		this.keys_=vnode.attrs.keys
		this.format_ = vnode.attrs.format || 'JSON'
		this.delimeter_	= vnode.attrs.delimeter || ';'
	}

	oncreate() {
		m.mount(document.getElementById('cards_export_status'), this.status_)
	}

	onremove() {
		m.mount(document.getElementById('cards_export_status'), null)
	}

	areRowsArr_(){
		return this.rows_.every(row => Array.isArray(row))
	}

	async generateJSON_() {
		const rows = []

		this.areRowsArr_()
			? rows.push(...this.rows_.map(row => {
					const rowObj = {}
					row.forEach((col, i) => rowObj[this.keys_[i]] = col)
					return rowObj
				}))
			: rows.push(...this.rows_)

		return JSON.stringify(rows)
	}

	async generateCSV_() {
		const rows = ['\uFEFF']

		if (this.writeHeader_) {
			rows.push(this.keys_.join(this.delimeter_) + '\n')
		}

		this.areRowsArr_()
			? rows.push(...this.rows_.map(row => {
					return row.join(this.delimeter_) + '\n'
				}))
			: rows.push(...this.rows_.map(row => {
					const rowsArr = []
					this.keys_.forEach(key => rowsArr.push(row[key]))
					return rowsArr.join(this.delimeter_) + '\n'
				}))

		return rows
	}

	async onExport_() {
		this.exporting_ = true

		try {
			let file
			let extension
			if (this.format_ === 'JSON') {
				extension = 'json'
				file = new Blob([await this.generateJSON_()])
			} else {
				extension = 'csv'
				const rows = await this.generateCSV_()
				file = new Blob(rows, { endings: 'native', type: 'binary' })
			}

			this.triggerDownloadFile(file, this.fileName_, extension)
		} catch (err) {
			if (err.status === 401) { return m.route.set('/login', { redirect: '/staff/export' }) }
			this.status_.error = `Ошибка во время экспорта: ${err.message}`
		}

		this.exporting_ = false
	}

	view() {
		return m('cards_export', [
			m('#cards_export_status'),
			this.name_ && m('.card-header', this.name_),
			m('nav.navbar.navbar-expand-lg.navbar-light.bg-light', [
				m('form.form-inline.my-2', { onsubmit: event => { event.preventDefault(); this.onExport_() } }, [
					m('select.custom-select', {
						value: this.format_,
						oninput: m.withAttr('value', value => this.format_ = value),
						disabled: this.exporting_
					}, [
						m('option', { value: 'JSON', selected: this.format_ === 'JSON' }, 'В формате JSON'),
						m('option', { value: 'CSV', selected: this.format_ === 'CSV' }, 'В формате CSV')
					]),

					this.format_ === 'CSV' ?
						[
							// Choose delitmeter
							m('select.custom-select.mx-2', {
								value: this.delimeter_,
								oninput: m.withAttr('value', value => this.delimeter_ = value)
							}, [
								m('option', { value: ';', selected: this.delimeter_ === ';' }, 'разделитель ";"'),
								m('option', { value: ',', selected: this.delimeter_ === ',' }, 'разделитель ","'),
								m('option', { value: '\t', selected: this.delimeter_ === '\t' }, 'разделитель табуляция')
							]),

							// Write header?
							m('.custom-control.custom-checkbox', [
								m('input.custom-control-input', {
									type: 'checkbox',
									checked: this.writeHeader_,
									disabled: this.exporting_
								}),
								m('label.custom-control-label', {
									onclick: () => { this.writeHeader_ = !this.writeHeader_ },
									disabled: this.exporting_
								}, 'Записывать заголовок')
							])
						] : null,

					m('button.btn.btn-outline-dark.ml-2', { type: 'submit', disabled: this.exporting_ }, m('i.fa.fa-download'))

				]) // form
			]), // nav

		])
	}
}

export default TableExporter