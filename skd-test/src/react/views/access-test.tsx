import * as React from 'react'
import { Table, Icon, Segment, Dropdown, Message, Button, Form } from 'semantic-ui-react'
import ConfigModel from '../models/config'
import { connect } from 'react-redux'
import CardModel from '../models/card'
import { AccessPointModel } from '../models/access_point/access-point'

interface AccessTestProps {
  main_config: ConfigModel
  auth_token: string
}

interface AccessTestState {
  cards: CardModel[]
  points: AccessPointModel[]
  card?: CardModel
  point?: AccessPointModel
  error?: string
}

class AccessTest extends React.Component<AccessTestProps, AccessTestState> {
  private static readonly stages_: string[] = ['Чтение карты', 'Запрос доступа', 'Ответ на запрос доступа']
  private token_: string = ''

  constructor(props: AccessTestProps) {
    super(props)
    this.state = { cards: [], points: [] }
    this.loadData()
  }

  public componentDidMount() {
    this.token_ = this.props.auth_token
    this.loadData()
  }

  public componentDidUpdate() {
    if (this.token_ !== this.props.auth_token) {
      this.token_ = this.props.auth_token
      this.loadData()
    }
  }

  private loadData() {
    CardModel.loadAll(this.props.main_config.host, this.props.auth_token)
      .then(cards => {
        this.setState({ ...this.state, cards: cards })
        return AccessPointModel.loadAll(this.props.main_config.host, this.props.auth_token)
      })
      .then(points => {
        this.setState({ ...this.state, points })
      })
      .catch(err => {
        this.setState({ ...this.state, error: err.message })
      })
  }

  private startTest() {

  }

  public render() {
    return(
      <div>
        <Segment>
          {this.state.error ? <Message negative>{this.state.error}</Message> : null}
          <Form onSubmit={event => { event.preventDefault(); this.startTest() } }>
            <Form.Group widths='equal'>
              <Form.Select
                placeholder='Выберите карту' fluid search selection label='Карта'
                options={this.state.cards.map(card => { return { key: card.code, value: card.code, text: `${card.code}: ${card.comment}` } })}
                onChange={(event: any) => { this.setState({ ...this.state, card: this.state.cards.find(card => card.code === event.target.value) }) }}
              />
              <Form.Select
                placeholder='Выберите точку прохода' fluid search selection label='Точка прохода'
                options={this.state.points.map(point => { return { key: point.uuid, value: point.uuid, text: point.name } })}
                onChange={(event: any) => { this.setState({ ...this.state, point: this.state.points.find(point => point.uuid === event.target.value) }) }}
              />
            </Form.Group>
            <Button type='submit'>Начать</Button>
          </Form>
        </Segment>
        <Table celled>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Стадия</Table.HeaderCell>
              <Table.HeaderCell>Статус</Table.HeaderCell>
            </Table.Row>
          </Table.Header>

          <Table.Body>
            {AccessTest.stages_.map(stage => {
              return (
                <Table.Row key={stage}>
                  <Table.Cell>{stage}</Table.Cell>
                  <Table.Cell warning><Icon name='attention'/> Ожидается</Table.Cell>
                </Table.Row>
              )
            })}
          </Table.Body>
        </Table>
      </div>
    )
  }

  public static mapStateToProps(state: any) {
    return {
      main_config: state.mainMenu.main_config,
      auth_token: state.mainMenu.auth_token
    }
  }
}

export default connect(AccessTest.mapStateToProps)(AccessTest)
