import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class KoneectApi implements ICredentialType {
	name = 'koneectApi';

	displayName = 'Koneect API';

	icon = 'file:../icons/koneect.svg' as const;

	documentationUrl = 'https://koneect.com.br';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description: 'Chave de API do Koneect (painel → Configurações)',
		},
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			default: 'https://api.koneect.com.br/api/v1',
			placeholder: 'https://api.koneect.com.br/api/v1',
			description: 'Altere apenas para instalações próprias (self-hosted)',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				'X-API-Key': '={{$credentials.apiKey.trim()}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl.replace(/\\/+$/, "")}}',
			url: '/auth/me',
			method: 'GET',
		},
	};
}
