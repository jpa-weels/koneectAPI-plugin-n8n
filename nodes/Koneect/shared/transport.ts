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

/** Upload multipart (padrão POST /media/upload), montado à mão pra não depender de pacote externo. */
export async function koneectUploadMedia(
	this: IExecuteFunctions,
	file: Buffer,
	fileName: string,
	mimeType: string,
	sessionId: string,
	endpoint = '/media/upload',
): Promise<IDataObject> {
	const credentials = await this.getCredentials('koneectApi');
	const boundary = `----koneect${Date.now().toString(16)}`;
	const safeName = fileName.replace(/["\r\n]/g, '_');
	const body = Buffer.concat([
		Buffer.from(
			(sessionId
				? `--${boundary}\r\nContent-Disposition: form-data; name="session_id"\r\n\r\n${sessionId}\r\n`
				: '') +
				`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${safeName}"\r\n` +
				`Content-Type: ${mimeType}\r\n\r\n`,
		),
		file,
		Buffer.from(`\r\n--${boundary}--\r\n`),
	]);

	const response = (await this.helpers.httpRequestWithAuthentication.call(this, 'koneectApi', {
		method: 'POST',
		url: `${normalizeBaseUrl(credentials.baseUrl as string | undefined)}${endpoint}`,
		headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}` },
		body,
	})) as string | IDataObject;

	return typeof response === 'string' ? (JSON.parse(response) as IDataObject) : response;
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
