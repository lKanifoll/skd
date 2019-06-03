'use strict'
import m from 'mithril'
import AccessPointsFactory from '../models/access-point/access-points-factory'
import uuid from 'uuid/v1'

export default class TerritoryList {
  constructor() {
    this.mTerras_ = new Map()
    this.status_ = m('')
  }

  set error(message) {
    this.status_ = m('div', { class: 'alert alert-danger', role: 'alert' }, message)
  }

  oncreate() {
    AccessPointsFactory.loadAll()
      .then(points => {
        points.forEach(point => {
          point.tags.forEach(tag => {
            let array = this.mTerras_.get(tag)
            if (array === undefined) {
              array = []
              this.mTerras_.set(tag, array)
            }
            if (array.find(item => { return point.uuid === item.uuid }) === undefined) {
              array.push(point)
            }
          })
        })
        this.mTerras_.set('Все точки прохода', points)
      })
      .catch(err => {
        this.error = err.message
      })
  }

  createTerritories() {
    const ret = []
    this.mTerras_.forEach((points, tag) => {
      const id = uuid()
      ret.push(m('div', { key: `tag#${id}`, class: 'card' }, [
        m('div', { class: 'card-header', id: `heading${id}` }, m('button', {
          class: 'btn btn-link collapsed',
          'data-toggle': 'collapse',
          'data-target': `#collapse${id}`,
          'aria-expanded': 'false',
          'aria-controls': `collapse${id}`
        }, tag)),
        m('div', { id: `collapse${id}`, class: 'collapse', 'aria-labelledby': `heading${id}` }, [
          m('ul', { class: 'list-group' }, [
            points.map(point => {
              return m('li', { key: point.uuid ,class: 'list-group-item' }, [
                m('p', { class: 'font-weight-bold' }, `${point.name}:`),
                m('p', `${point.terraA} <-> ${point.terraB}`)
              ])
            })
          ])
        ])
      ]))
    })

    return ret
  }

  view() {
    return m('territory_list', [
      this.status_,
      m('h3', { class: 'text-center' }, 'Территории'),
      m('br'),
      this.createTerritories(),
      m('br')
    ])
  }
}
