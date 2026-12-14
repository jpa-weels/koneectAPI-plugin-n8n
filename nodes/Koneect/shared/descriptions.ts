import type { INodeProperties } from 'n8n-workflow';

export function showFor(resource: string, operations?: string[]) {
	return operations
		? { show: { resource: [resource], operation: operations } }
		: { show: { resource: [resource] } };
}

export const sessionIdSelect: INodeProperties = {
	displayName: 'Session',
	name: 'sessionId',
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	required: true,
	description: 'WhatsApp instance (session) used by this operation',
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			placeholder: 'Select a session...',
			typeOptions: { searchListMethod: 'getSessions', searchable: true },
		},
		{
			displayName: 'By ID',
			name: 'id',
			type: 'string',
			placeholder: 'e.g. 3f2b6c1e-0000-0000-0000-000000000000',
		},
	],
};
