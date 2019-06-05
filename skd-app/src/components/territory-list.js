'use strict'
import m from 'mithril'
import AccessPointsFactory from '../models/access-point/access-points-factory'
import uuid from 'uuid/v1'
import Status from './status'
import vis from 'vis'

export default class TerritoryList {
  constructor() {
    this.mTerras_ = new Map()
    this.status_ = new Status()
    this.vis_ = null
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
        this.mTerras_.set('Все точки прохода', points)

        // Create graph
        const data = { nodes: null, edges: null }
        data.nodes = new vis.DataSet(points.map(point => {
          return {
            id: point.uuid,
            label: point.name,
            group: point.type === 'single' ? point.terra : point.side_a_terra + point.side_b_terra
          }
        }))
        const edges = []
        points.forEach((point, idx) => {
          for (let i = idx + 1; i < points.length; ++i) {
            const other = points[i]
            if (point.type === 'single') {
              if (other.type === 'single') {
                if (point.terra === other.terra) { edges.push({ from: point.uuid, to: other.uuid, label: point.terra }) }
              } else {
                if (point.terra === other.side_a_terra || point.terra === other.side_b_terra) { edges.push({ from: point.uuid, to: other.uuid, label: point.terra }) }
              }
            } else {
              if (other.type === 'single') {
                if (other.terra === point.side_a_terra || other.terra === point.side_b_terra) { edges.push({ from: other.uuid, to: point.uuid, label: point.terra }) }
              } else {
                if (other.side_a_terra === point.side_a_terra || other.side_a_terra === point.side_b_terra ) {
                  edges.push({ from: other.uuid, to: point.uuid, label: other.side_a_terra })
                } else if (other.side_b_terra === point.side_b_terra || other.side_b_terra === point.side_a_terra) {
                  edges.push({ from: other.uuid, to: point.uuid, label: other.side_b_terra })
                }
              }
            }
          }
        })
        data.edges = new vis.DataSet(edges)
        const options = {
          nodes: {
            shape: 'box',
            font: { size: 18 },
            borderWidth: 2
          },
          edges: {
            smooth: false
          },
          physics: false,
          // layout: {
          //   hierarchical: { direction: 'UD' }
          // }
        }
        this.vis_ = new vis.Network(document.getElementById('access_points_graph'), data, options)
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login') }
        this.status_.error = err.message
      })
  }

  onremove() {
    this.vis_ = null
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
      // m('h3', { class: 'text-center' }, 'Территории'),
      // m('br'),
      // this.createTerritories(),
      // m('br'),
      // m('h3.text-center', 'Точки прохода'),
      m('#access_points_graph.border.border-dark', { style: { width: '1024px', height: '720px' } }),
      m('br')
    ])
  }
}
