'use strict'
import m from "mithril";

class BasicView {
	constructor() {
		this.icons = {
			warning: 'i.fas.fa-exclamation-triangle',
			error: 'i.fas.fa-exclamation-triangle',
			info: 'i.fas.fa-info-circle',
			success: 'i.fas.fa-check-circle',
		}
	}

	handleExpand_(e) {
		const caret = e.currentTarget.querySelector('i')
		caret.className = caret.className.replace(/right|down/, match => {
			return match === 'right' ? 'down' : 'right'
		})
	}

	getIcon_(type) {
		return Object.keys(this.icons).some(key => key === type)
			? m(this.icons[type], { style: { marginRight: '4px' } })
			: null
	}

	getCaret_(isExpanded) {
		return m(`i.fas.fa-caret-${isExpanded ? 'down' : 'right'}`, {
			style: {
				marginRight: '4px',
				width: '16px',
				height: '16px',
				verticalAlign: 'middle',
				textAlign: 'center'
			}
		})
	}
}

export default BasicView