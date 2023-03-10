/**
 * Authorization module
 * @module util/authorization
 * @see Authorization
 * @see AuthCheck
 * @see AuthUserModel
 */

const MANAGER_RIGHTS = new Map([
	['/api/v1/cards', { requestMethods: new Set(['GET']) }],
	['/api/v1/staff', { requestMethods: new Set(['GET']) }],
	['/api/v1/access_points', { requestMethods: new Set(['GET']) }],
	['/api/v1/access_profiles', { requestMethods: new Set(['GET']) }],
	['/api/v1/audit_events', { requestMethods: new Set(['GET']) }],
	['/api/v1/access_events', { requestMethods: new Set(['GET']) }],
	['/api/v1/notification_events/error_codes', { requestMethods: new Set(['GET']) }],
	['/api/v1/notification_events', { requestMethods: new Set(['GET']) }],
	['/api/v1/alerts', { requestMethods: new Set(['GET']) }],
	['/api/v1/schedules', { requestMethods: new Set(['GET']) }],
	['/api/v1/info', { requestMethods: new Set(['GET']) }],
	['/api/v1/directories', { requestMethods: new Set(['GET']) }],
	['/api/v1/staff_properties', { requestMethods: new Set(['GET']) }],
	['/api/v1/commands', { requestMethods: new Set(['GET']) }],
	['/api/v1/images', { requestMethods: new Set(['GET']) }],
	['/api/v1/certificate', { requestMethods: new Set(['GET']) }],
	['/api/v1/tt_export', { requestMethods: new Set(['GET']) }],
	['/api/v1/tt_report', { requestMethods: new Set(['GET']) }],
	['/api/v1/access_confirmation', { requestMethods: new Set(['GET']) }],
	['/sse', { requestMethods: new Set(['GET']) }]
])

const INSTALLER_RIGHTS = [
	['/sse', { requestMethods: 'all' }],
	['/api/v1/access_points', { requestMethods: 'all' }],
	['/api/v1/access_points_automations', { requestMethods: 'all' }],
	['/api/v1/notification_events/user_defined_notifications', { requestMethods: 'all' }],
	['/api/v1/certificate', { requestMethods: 'all' }],
	['/api/v1/commands', { requestMethods: 'all' }],
	['/api/v1/controller_search', { requestMethods: 'all' }],
	['/api/v1/date_time', { requestMethods: 'all' }],
	['/api/v1/device_search', { requestMethods: 'all' }],
	['/api/v1/devices', { requestMethods: 'all' }],
	['/api/v1/firmware_update', { requestMethods: 'all' }],
	['/api/v1/info', { requestMethods: 'all' }],
	['/api/v1/licence', { requestMethods: 'all' }],
	['/api/v1/network', { requestMethods: 'all' }],
	['/api/v1/onvif', { requestMethods: 'all' }],
	['/api/v1/osdp_update', { requestMethods: 'all' }],
	['/api/v1/osdp', { requestMethods: 'all' }],
	['/api/v1/r3', { requestMethods: 'all' }],
	['/api/v1/share_vpn', { requestMethods: 'all' }],
	['/api/v1/vpn', { requestMethods: 'all' }],
	['/api/v1/license_plate_recognition', { requestMethods: 'all' }]
]

const USER_RIGHTS = new Map([
	['/api/v1/access_confirmation', { requestMethods: new Set(['GET']) }],
	['/api/v1/access_points', { requestMethods: new Set(['GET']) }]
])

const roles = {
	'manager' : MANAGER_RIGHTS,
	'installer' : INSTALLER_RIGHTS,
	'user': USER_RIGHTS
}

// TODO загатовка для авторизации, пока нигде не используется
class Authorization {
	static isAuthorized(role, path, httpMethod) {
		const rights = this[role]
		return !!(
			rights
			&& rights.has(path)
			&& (rights.get(path).requestMethods === 'all' || rights.get(path).requestMethods.has(httpMethod))
		)
	}

	static get user() { return USER_RIGHTS }

	static get manager() { return MANAGER_RIGHTS }

	static get installer() { return INSTALLER_RIGHTS }

	static get roles() { return roles }
}

module.exports = Authorization