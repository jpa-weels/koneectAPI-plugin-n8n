import type { INodeProperties } from 'n8n-workflow';

import { showFor } from '../shared/descriptions';

export const presenceDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: showFor('presence'),
		options: [
			{
				name: 'Set Presence',
				value: 'set',
				action: 'Set presence',
				description: 'Show typing, recording or online status. Works on QR code sessions only.',
			},
		],
		default: 'set',
	},
	{
		displayName: 'State',
		name: 'presenceState',
		type: 'options',
		default: 'composing',
		options: [
			{ name: 'Offline', value: 'unavailable' },
			{ name: 'Online', value: 'available' },
			{ name: 'Paused (Clear Typing/Recording)', value: 'paused' },
			{ name: 'Recording Audio', value: 'recording' },
			{ name: 'Typing', value: 'composing' },
		],
		description:
			'Typing and recording expire after a few seconds on WhatsApp; send Paused when finished',
		displayOptions: showFor('presence', ['set']),
	},
	{
		displayName: 'Chat',
		name: 'presenceTo',
		type: 'string',
		default: '',
		required: true,
		placeholder: '5511999999999 or 123456789-987654321@g.us',
		description: 'Phone number or JID of the chat that will see the status',
		displayOptions: {
			show: {
				resource: ['presence'],
				operation: ['set'],
				presenceState: ['composing', 'recording', 'paused'],
			},
		},
	},
];
