import type { INodeProperties } from 'n8n-workflow';

import { showFor } from '../shared/descriptions';

const needsGroup = ['getMetadata', 'getParticipants', 'addParticipants', 'removeParticipants'];

export const groupDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: showFor('group'),
		options: [
			{ name: 'Add Participants', value: 'addParticipants', action: 'Add participants' },
			{ name: 'Create', value: 'create', action: 'Create a group' },
			{ name: 'Get Many', value: 'getAll', action: 'Get many groups' },
			{ name: 'Get Metadata', value: 'getMetadata', action: 'Get group metadata' },
			{ name: 'Get Participants', value: 'getParticipants', action: 'Get group participants' },
			{ name: 'Remove Participants', value: 'removeParticipants', action: 'Remove participants' },
		],
		default: 'getAll',
	},
	{
		displayName: 'Group JID',
		name: 'groupJid',
		type: 'string',
		default: '',
		required: true,
		placeholder: '123456789-987654321@g.us',
		displayOptions: showFor('group', needsGroup),
	},
	{
		displayName: 'Group Name',
		name: 'groupName',
		type: 'string',
		default: '',
		required: true,
		displayOptions: showFor('group', ['create']),
	},
	{
		displayName: 'Participants',
		name: 'participants',
		type: 'string',
		default: '',
		required: true,
		placeholder: '5511999999999, 5511888888888',
		description: 'Comma-separated phone numbers',
		displayOptions: showFor('group', ['create', 'addParticipants', 'removeParticipants']),
	},
];
