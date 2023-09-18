const axios = require('axios');
const https = require('https');
const intel = require('intel');
const NODE_RED_ADMIN_API = 'https://localhost:8000';
const ROUTER_FLOW_ID = '5f6e06d5.c6dd48';
const agent = new https.Agent({rejectUnauthorized: false});
const redis = require('redis')
const config = require("config");
const db = redis.createClient(config.redis_main)
process.on('SkdClose', () => {
  db.quit()
})
/**
 * The NodeRedFlowManager class provides methods for managing Node-RED flows.
 * @class
 */
class NodeRedFlowManager {
  /**
   * An object containing the mapping of IDs to access point types.
   * @static
   */
  static switchIdMap = {
    'single': 'cb969ef71a78f84c',
    'double': 'beb090328191b36c',
    'turnstile': 'b439f24a98226aaf',
    'turnstile_with_card_box': '1756d39b1d4de8fc',
    'barrier': '59ce937bebaa95b4',
    'lift': '1a54f028e02d5b24',
    'mantrap': '74ae2b14.ab8354'
  }

  /**
   * Logger
   * @static
   */
  static log = intel.getLogger('UTILS.NODE_RED_FLOW_MANAGER')

  static #username = 'admin'
  static #password = 'abc12345'
  static #accessToken = null;
  static #accessTokenExpiresAt = 0;

  /**
   * Static method for user authentication.
   * @returns {Promise<String>} Access token.
   * @throws {Error} Authentication error.
   * @static
   */
  static async authenticate() {
    try {
      // Check if the current time is less than the token expiration time and if the token exists
      if (Date.now() < this.#accessTokenExpiresAt && this.#accessToken) {
        // If the token is valid, just return it
        return this.#accessToken;
      }

      // If the token is expired or doesn't exist, get a new one
      const response = await axios.post(`${NODE_RED_ADMIN_API}/auth/token`, {
        client_id: 'node-red-admin',
        grant_type: 'password',
        scope: '*',
        username: this.#username,
        password: this.#password,
      }, {httpsAgent: agent});

      // Save the new token and its expiration time
      this.#accessToken = response.data.access_token;

      // Set the expiration to 1 hour from now
      this.#accessTokenExpiresAt = Date.now() + 3600 * 1000;
      return this.#accessToken;
    } catch (err) {
      this.log.error('Authentication error:', err);
      throw err;
    }
  }

  /**
   * Checks if a flow with the given id exists.
   * @param {String} id - Flow ID.
   * @returns {Promise<Boolean>} Returns true if the flow exists, otherwise false.
   * @throws {Error} Error getting the list of flows.
   * @static
   */
  static async exists(id) {
    try {
      const token = await this.authenticate();

      const config = {
        httpsAgent: agent,
        headers: {'Authorization': `Bearer ${token}`}
      };

      // Get the list of all flows
      const response = await axios.get(`${NODE_RED_ADMIN_API}/flows`, config);

      // Check if a flow with the given id exists
      return response.data.some(flow => flow.id === id);
    } catch (err) {
      this.log.error('Error checking flow existence:', err);
      throw err;
    }
  }

  /**
   * Creates a new flow and links it to an existing router flow.
   * @param {String} name - Name of the new flow.
   * @param {String} accessPointType - Access point type.
   * @param {String} id - ID of the new flow.
   * @param {Array} flow - Set of nodes for the new flow.
   * @throws {Error} Error creating and linking the flow.
   * @static
   */
  static async createAndLinkFlow(name, accessPointType, id, flow) {
    try {
      if (await this.exists(id)) {
        await this.deleteFlow(id)
      }
      const token = await this.authenticate();

      const config = {
        httpsAgent: agent,
        headers: {'Authorization': `Bearer ${token}`}
      };

      // Create a new link in node for the new flow
      const linkInNode = flow.find(node => node.type === 'link in');
      const newLinkOutId = id;

      // Link the link in node to the new link out node in the router flow
      linkInNode.links = [newLinkOutId];

      const newFlow = {
        id: id,
        label: name,
        nodes: flow,
        configs: []
      };

      // Create a new flow
      let response = await axios.post(`${NODE_RED_ADMIN_API}/flow`, newFlow, config);
      this.log.debug('Flow created:', response.data);

      // Save the ID of the link in node for the new flow
      const newLinkId = linkInNode.id;

      // Get the current router flow
      response = await axios.get(`${NODE_RED_ADMIN_API}/flow/${ROUTER_FLOW_ID}`, config);
      const routerFlow = response.data;

      // Find the switch node for the specified access point type
      const switchNode = routerFlow.nodes.find(node => node.type === 'switch' && node.id === this.switchIdMap[accessPointType]);

      // Add a new rule to the switch node for the custom algorithm
      const ruleIndex = switchNode.rules.push({
        t: "eq",
        v: id,
        vt: "str"
      }) - 1; // index of the new rule

      // Increase the number of outputs for the switch node
      switchNode.outputs = switchNode.rules.length;

      // Find the last link out node in the switch node
      const lastLinkOutNode = routerFlow.nodes
        .filter(node => node.type === 'link out' && switchNode.wires.flat().includes(node.id))
        .sort((nodeA, nodeB) => nodeB.y - nodeA.y)[0]; // sort to take the node with the highest y value

      // If there is a last link out node, the y coordinate of the new node will be y of the last node + 40, otherwise it will be y coordinate of the switch node + 100
      const newY = lastLinkOutNode ? lastLinkOutNode.y + 40 : switchNode.y + 100;
      const newX = lastLinkOutNode ? lastLinkOutNode.x : switchNode.x + 100;

      // Create a new link out node for the new flow and link it to the switch node and link in node of the new flow
      const newLinkOutNode = {
        id: newLinkOutId,
        type: 'link out',
        z: ROUTER_FLOW_ID,
        name: name,
        links: [newLinkId],
        x: newX,
        y: newY,
        wires: []
      };
      routerFlow.nodes.push(newLinkOutNode);

      // Link the new link out node to the switch node
      switchNode.wires[ruleIndex] = [newLinkOutNode.id];

      // Update the router flow
      response = await axios.put(`${NODE_RED_ADMIN_API}/flow/${ROUTER_FLOW_ID}`, routerFlow, config);
      this.log.debug('Router flow updated:', response.data);
    } catch (err) {
      this.log.error('Error creating and linking flow:', err);
      throw err;
    }
  }

  /**
   * Deletes an existing flow.
   * @param {String} id - ID of the flow to delete.
   * @throws {Error} Error deleting the flow.
   * @static
   */
  static async deleteFlow(id) {
    try {
      // Perform authentication
      const token = await this.authenticate();

      const config = {
        httpsAgent: agent,
        headers: {'Authorization': `Bearer ${token}`}
      };

      // Get the current router flow
      let response = await axios.get(`${NODE_RED_ADMIN_API}/flow/${ROUTER_FLOW_ID}`, config);
      const routerFlow = response.data;

      // Find the link out node associated with the custom algorithm
      const linkOutNode = routerFlow.nodes.find(node => node.id === id && node.type === 'link out');
      if (!linkOutNode) {
        throw new Error('No link out node associated with custom algorithm found');
      }

      // Get the ID of the link in node that the link out node is linked to
      const linkInId = linkOutNode.links[0];

      // Get all nodes
      response = await axios.get(`${NODE_RED_ADMIN_API}/flows`, config);
      const allNodes = response.data;

      // Find the link in node with the specified ID
      const linkInNode = allNodes.find(node => node.id === linkInId);
      if (!linkInNode) {
        throw new Error('No link in node associated with custom algorithm found');
      }

      // Delete the flow
      response = await axios.delete(`${NODE_RED_ADMIN_API}/flow/${linkInNode.z}`, config);
      this.log.debug('Flow deleted:', response.data);

      // Remove the link out node from the router flow
      const linkOutNodeIndex = routerFlow.nodes.findIndex(node => node.id === id);
      if (linkOutNodeIndex !== -1) {
        routerFlow.nodes.splice(linkOutNodeIndex, 1);
      }

      // Find all switch nodes and for each one:
      // remove the rule and associated wire, update the number of outputs
      routerFlow.nodes.forEach(node => {
        if (node.type === 'switch' && node.wires.some(wire => wire.includes(id))) {
          const ruleIndex = node.rules.findIndex(rule => rule.v === id);
          if (ruleIndex !== -1) {
            node.rules.splice(ruleIndex, 1);
            node.wires.splice(ruleIndex, 1);
          }
          node.outputs = node.rules.length;
        }
      });

      // Update the router flow
      response = await axios.put(`${NODE_RED_ADMIN_API}/flow/${ROUTER_FLOW_ID}`, routerFlow, config);
      this.log.debug('Router flow updated:', response.data);
    } catch (err) {
      this.log.error('Error deleting flow:', err);
      throw err;
    }
  }

  /**
   * Gets all flows from Node-RED.
   * @throws {Error} Error getting flows.
   * @returns {Promise<Array>} Promise that resolves to an array of objects representing the flows.
   * @static
   */
  static async getAllFlows() {
    try {
      // Perform authentication
      const token = await this.authenticate();

      const config = {
        httpsAgent: agent,
        headers: {'Authorization': `Bearer ${token}`}
      };

      // Get the list of all flows
      const response = await axios.get(`${NODE_RED_ADMIN_API}/flows`, config);

      // Return the flows
      return response.data;
    } catch (err) {
      this.log.error('Error getting all flows:', err);
      throw err;
    }
  }

  static checkAndUpdateFlows() {
    return new Promise((resolve, reject) => {
      db.lrange('skd_modules_list_all', 0, -1, async (err, redisIds) => {
        if (err) {
          reject(err)
          return
        }

        try {
          for (const id of redisIds) {
            const flowExists = await this.exists(id)
            if (!flowExists) {
              const key = `skd_module:${id}`
              db.hgetall(key, async (err, result) => {
                if (err) {
                  throw err
                } else {
                  if (result.access_point) {
                    result.access_point = JSON.parse(result.access_point)
                  }
                  if (result.flow) {
                    result.flow = JSON.parse(result.flow)
                  }

                  await this.createAndLinkFlow(result.name, result.access_point_type, result.id, result.flow)
                }
              })
            }
          }

          resolve()
        } catch (error) {
          reject(error)
        }
      })
    })
  }

}

module.exports = NodeRedFlowManager;