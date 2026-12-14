import type {
	IDataObject,
	IExecuteFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
} from 'n8n-workflow';

type KoneectContext = IExecuteFunctions | IHookFunctions | ILoadOptionsFunctions;

interface KoneectRequestOptions {
	body?: IDataObject;
	qs?: IDataObject;
	sessionId?: string;
}

function normalizeBaseUrl(baseUrl?: string): string {
	return (baseUrl ?? 'https://api.koneect.com.br/api/v1').trim().replace(/\/+$/, '');
}

export async function koneectApiRequest(
	this: KoneectContext,
	method: IHttpRequestMethods,
	endpoint: string,
	options: KoneectRequestOptions = {},
) {
	const credentials = await this.getCredentials('koneectApi');
	const requestOptions: IHttpRequestOptions = {
		method,
		url: `${normalizeBaseUrl(credentials.baseUrl as string | undefined)}${endpoint}`,
		json: true,
	};

	if (options.qs && Object.keys(options.qs).length > 0) requestOptions.qs = options.qs;
	if (options.body && Object.keys(options.body).length > 0) requestOptions.body = options.body;
	if (options.sessionId) requestOptions.headers = { 'X-Session-ID': options.sessionId };

	return await this.helpers.httpRequestWithAuthentication.call(this, 'koneectApi', requestOptions);
}
