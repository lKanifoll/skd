'use strict'
import m from 'mithril'
import AccessPointsFactory from '../models/access-point/access-points-factory'
import uuid from 'uuid/v1'
import Status from './status'
import cytoscape from 'cytoscape'

export default class TerritoryList {
  constructor() {
    this.mTerras_ = new Map()
    this.status_ = new Status()
    this.cy_ = null
  }

  oncreate() {
    m.mount(document.getElementById('territories_list_status'), this.status_)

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

        this.createTerrasGraph(this.mTerras_)
        this.createCytoView(points)

        this.mTerras_.set('Все точки прохода', points)
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login') }
        this.status_.error = err.message
      })
  }

  onremove() {
    this.cy_ = null
  }

  createCytoView(points)  {
    this.cy_ = cytoscape({
      container: document.getElementById('access_points_graph'),
      style: [
        {
          selector: 'node',
          style: { 'label': 'data(label)', 'color': '#ffffff' }
        },
        {
          selector: 'edge',
          style: { 'label': 'data(label)', 'color': '#ffffff' }
        },
        {
          selector: '[has_exit]',
          style: { 'background-color': '#000000' }
        }
      ]
    })

    let edges = []
    points.forEach((point, idx) => {
      for (let i = idx + 1; i < points.length; ++i) {
        const other = points[i]
        if (point.type === 'single') {
          if (other.type === 'single') {
            if (point.terra === other.terra) { edges.push({ source: point.uuid, target: other.uuid, label: point.terra }) }
          } else {
            if (point.terra === other.side_a_terra || point.terra === other.side_b_terra) { edges.push({ source: point.uuid, target: other.uuid, label: point.terra }) }
          }
        } else {
          if (other.type === 'single') {
            if (other.terra === point.side_a_terra || other.terra === point.side_b_terra) { edges.push({ source: other.uuid, target: point.uuid, label: other.terra }) }
          } else {
            if (other.side_a_terra === point.side_a_terra || other.side_a_terra === point.side_b_terra ) {
              edges.push({ source: other.uuid, target: point.uuid, label: other.side_a_terra })
            } else if (other.side_b_terra === point.side_b_terra || other.side_b_terra === point.side_a_terra) {
              edges.push({ source: other.uuid, target: point.uuid, label: other.side_b_terra })
            }
          }
        }
      }
    })

    edges = edges.filter(edge => edge.label)

    this.cy_.width(1024)
    this.cy_.height(720)
    this.cy_.minZoom(1)

    this.cy_.add(points.map(point => {
      return {
        group:'nodes',
        data: {
          id: point.uuid,
          label: point.name,
          has_exit: (point.terra === '' || point.side_a_terra === '' || point.side_b_terra === '') ? true : undefined
        },
      }
    }))
    this.cy_.add(edges.map(edge => { return { group: 'edges', data: edge } }))
    this.cy_.layout({
      name: 'circle',
      fit: true,
      padding: 10,
      avoidOverlap: true
    }).run()
    this.cy_.center()
    this.cy_.pan()
  }

  createTerrasGraph(terras) {
    const cy = cytoscape({
      container: document.getElementById('territories_graph'),
      style: [
        {
          selector: 'node',
          style: { 'label': 'data(id)', 'color': '#ffffff' }
        }
      ]
    })

    const nodes = []
    const edges = []
    const keys = Array.from(terras.keys())

    keys.forEach((key, idx) => {
      const points = terras.get(key)
      nodes.push({ group: 'nodes', data: { id: key } })
      for (let i = idx + 1; i < keys.length; ++i) {
        const otherKey = keys[i]
        terras.get(otherKey).forEach(otherPoint => {
          if (points.find(point => point.uuid === otherPoint.uuid) !== undefined) {
            return edges.push({ group: 'edges', data: { id: `${key} -> ${otherKey}`, source: key, target: otherKey } })
          }
        })
      }
    })

    cy.width(1024)
    cy.height(720)
    cy.minZoom(1)

    cy.add(nodes)
    cy.add(edges)
    cy.layout({
      name: 'circle',
      fit: true,
      padding: 10,
    }).run()
    cy.center()
    cy.pan()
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
                m('p', point.migration_path)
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
      m('#territories_list_status'),
      // this.createTerritories(),
      m('.card.shadow.mb-2', [
        m('.card-header', m('h3', 'Территории')),
        m('.card-body', m('#territories_graph.border.border-dark.bg-dark', { style: { 'min-width': '1024px', 'min-height': '720px', display: 'block' } }))
      ]),
      m('.card.shadow', [
        m('.card-header', m('h3', 'Точки прохода')),
        m('.card-body', m('#access_points_graph.border.border-dark.bg-dark', { style: { 'min-width': '1024px', 'min-height': '720px', display: 'block' } }))
      ]),
      m('br')
    ])
  }
}
