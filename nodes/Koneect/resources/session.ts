import type { INodeProperties } from 'n8n-workflow';

import { showFor } from '../shared/descriptions';

export const sessionOpsNeedingId = [
	'get',
	'getStatus',
	'getQr',
	'connect',
	'disconnect',
	'restart',
	'delete',
];

export const sessionDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: showFor('session'),
		options: [
			{
				name: 'Check Number on WhatsApp',
				value: 'checkOnWhatsApp',
				action: 'Check number on whatsapp',
			},
			{ name: 'Connect', value: 'connect', action: 'Connect a session' },
			{ name: 'Create', value: 'create', action: 'Create a session' },
			{ name: 'Delete', value: 'delete', action: 'Delete a session' },
			{ name: 'Disconnect', value: 'disconnect', action: 'Disconnect a session' },
			{ name: 'Get', value: 'get', action: 'Get a session' },
			{ name: 'Get Many', value: 'getAll', action: 'Get many sessions' },
			{ name: 'Get QR Code', value: 'getQr', action: 'Get the QR code' },
			{ name: 'Get Status', value: 'getStatus', action: 'Get session status' },
			{ name: 'Restart', value: 'restart', action: 'Restart a session' },
		],
		default: 'getAll',
	},
	{
		displayName: 'Name',
		name: 'sessionName',
		type: 'string',
		default: '',
		required: true,
		displayOptions: showFor('session', ['create']),
	},
	{
		displayName: 'Phone Number',
		name: 'phone',
		type: 'string',
		default: '',
		required: true,
		placeholder: '5511999999999',
		displayOptions: showFor('session', ['checkOnWhatsApp']),
	},
];
