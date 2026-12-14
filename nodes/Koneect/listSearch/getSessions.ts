import type {
	ILoadOptionsFunctions,
	INodeListSearchItems,
	INodeListSearchResult,
} from 'n8n-workflow';

import { koneectApiRequest } from '../shared/transport';

interface SessionSummary {
	session_id: string;
	name?: string;
	phone?: string;
	status?: string;
}

export async function getSessions(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const response = (await koneectApiRequest.call(this, 'GET', '/sessions')) as {
		sessions?: SessionSummary[];
	};
	const term = filter?.toLowerCase().trim();

	const results: INodeListSearchItems[] = (response.sessions ?? [])
		.filter((s) =>
			term
				? [s.name, s.phone, s.status, s.session_id].join(' ').toLowerCase().includes(term)
				: true,
		)
		.map((s) => ({
			name: `${s.name || s.session_id}${s.phone ? ` (${s.phone})` : ''}`,
			value: s.session_id,
			description: s.status,
		}));

	return { results };
}
