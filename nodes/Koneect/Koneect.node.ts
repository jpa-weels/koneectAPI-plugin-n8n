import type {
	IDataObject,
	JsonObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { getSessions } from './listSearch/getSessions';
import { contactDescription } from './resources/contact';
import { groupDescription } from './resources/group';
import { messageDescription } from './resources/message';
import { presenceDescription } from './resources/presence';
import { sessionDescription, sessionOpsNeedingId } from './resources/session';
import { sessionIdSelect } from './shared/descriptions';
import { koneectApiRequest, koneectUploadMedia } from './shared/transport';

// Aceita o link inteiro ou só o código do convite.
const inviteCodeOf = (value: string): string =>
	value.trim().replace(/^https?:\/\/chat\.whatsapp\.com\//, '');

const splitList = (value: string): string[] =>
	value
		.split(',')
		.map((v) => v.trim())
		.filter(Boolean);

export class Koneect implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Koneect',
		name: 'koneect',
		icon: 'file:../../icons/koneect.svg',
		group: ['output'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Send WhatsApp messages and manage sessions, contacts and groups with Koneect',
		defaults: { name: 'Koneect' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'koneectApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Contact', value: 'contact' },
					{ name: 'Group', value: 'group' },
					{ name: 'Message', value: 'message' },
					{ name: 'Presence', value: 'presence' },
					{ name: 'Session', value: 'session' },
				],
				default: 'message',
			},
			{
				...sessionIdSelect,
				displayOptions: { show: { resource: ['message', 'contact', 'group', 'presence'] } },
			},
			{
				...sessionIdSelect,
				displayOptions: { show: { resource: ['session'], operation: sessionOpsNeedingId } },
			},
			...messageDescription,
			...presenceDescription,
			...sessionDescription,
			...contactDescription,
			...groupDescription,
		],
	};

	methods = { listSearch: { getSessions } };

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const out: INodeExecutionData[] = [];
		const resource = this.getNodeParameter('resource', 0) as string;
		const operation = this.getNodeParameter('operation', 0) as string;

		for (let i = 0; i < items.length; i++) {
			try {
				const sessionId =
					resource === 'session' && !sessionOpsNeedingId.includes(operation)
						? ''
						: (this.getNodeParameter('sessionId', i, '', { extractValue: true }) as string);
				const p = (name: string, fallback: unknown = '') =>
					this.getNodeParameter(name, i, fallback);

				let method: IHttpRequestMethods = 'GET';
				let endpoint = '';
				let body: IDataObject = {};
				let qs: IDataObject = {};
				let pick: string | undefined;

				// Upload é multipart, não passa pelo request JSON do resto.
				if (resource === 'message' && operation === 'uploadMedia') {
					const property = p('binaryPropertyName', 'data') as string;
					const binary = this.helpers.assertBinaryData(i, property);
					const uploaded = await koneectUploadMedia.call(
						this,
						await this.helpers.getBinaryDataBuffer(i, property),
						binary.fileName ?? 'file',
						binary.mimeType,
						sessionId,
					);
					out.push({ json: uploaded, pairedItem: { item: i } });
					continue;
				}

				switch (`${resource}.${operation}`) {
					case 'message.sendText':
					case 'message.sendImage':
					case 'message.sendVideo':
					case 'message.sendAudio':
					case 'message.sendDocument':
					case 'message.sendSticker':
					case 'message.sendContact':
					case 'message.sendLocation':
					case 'message.sendPoll':
					case 'message.sendTemplate': {
						method = 'POST';
						endpoint = '/messages/send';
						body = { sessionId, to: p('to') as string };
						switch (operation) {
							case 'sendText':
								body.text = p('text');
								break;
							case 'sendImage':
								body.imageUrl = p('imageUrl');
								body.caption = p('caption');
								break;
							case 'sendVideo':
								body.videoUrl = p('videoUrl');
								body.caption = p('caption');
								break;
							case 'sendAudio':
								body.audioUrl = p('audioUrl');
								break;
							case 'sendDocument':
								body.documentUrl = p('documentUrl');
								body.fileName = p('fileName');
								body.caption = p('caption');
								break;
							case 'sendSticker':
								body.stickerUrl = p('stickerUrl');
								break;
							case 'sendContact':
								body.contact = { name: p('contactName'), phone: p('contactPhone') };
								break;
							case 'sendLocation':
								body.location = {
									latitude: p('latitude', 0),
									longitude: p('longitude', 0),
									name: p('locationName'),
									address: p('address'),
								};
								break;
							case 'sendTemplate': {
								const template: IDataObject = {
									name: p('templateName'),
									language: p('templateLanguage'),
								};
								const rawComponents = p('templateComponents', '') as string | IDataObject[];
								if (rawComponents && rawComponents !== '') {
									template.components =
										typeof rawComponents === 'string' ? JSON.parse(rawComponents) : rawComponents;
								} else {
									const vars = (
										(p('templateVariables', {}) as { values?: Array<{ value: string }> }).values ??
										[]
									).map((v) => ({ type: 'text', text: v.value }));
									if (vars.length > 0) template.components = [{ type: 'body', parameters: vars }];
								}
								body.template = template;
								break;
							}
							case 'sendPoll': {
								const opts = (
									(p('pollOptions', {}) as { values?: Array<{ value: string }> }).values ?? []
								)
									.map((o) => o.value)
									.filter(Boolean);
								if (opts.length < 2) {
									throw new NodeOperationError(this.getNode(), 'A poll needs at least 2 options', {
										itemIndex: i,
									});
								}
								body.poll = {
									question: p('pollQuestion'),
									options: opts,
									multiSelect: p('multiSelect', false),
								};
								break;
							}
						}
						const extra = p('additionalFields', {}) as IDataObject;
						if (extra.delay) body.delay = extra.delay;
						if (extra.replyTo) body.replyTo = extra.replyTo;
						if (extra.viewOnce) body.viewOnce = true;
						if (extra.mentionedJid) body.mentionedJid = splitList(extra.mentionedJid as string);
						break;
					}
					case 'message.resend':
						method = 'POST';
						endpoint = `/messages/${encodeURIComponent(p('rowId') as string)}/resend`;
						break;
					case 'message.getInfo':
						endpoint = `/messages/${encodeURIComponent(p('rowId') as string)}`;
						break;
					case 'message.getAll':
						endpoint = '/messages';
						qs.session_id = sessionId;
						break;
					case 'message.edit':
						method = 'PUT';
						endpoint = `/messages/${encodeURIComponent(p('messageId') as string)}`;
						body = {
							sessionId,
							chatJid: p('chatJid'),
							messageId: p('messageId'),
							text: p('newText'),
						};
						break;
					case 'message.delete':
						method = 'DELETE';
						endpoint = `/messages/${encodeURIComponent(p('messageId') as string)}`;
						body = { sessionId, chatJid: p('chatJid'), messageId: p('messageId') };
						break;
					case 'message.markAsRead':
						method = 'POST';
						endpoint = '/messages/read';
						body = { sessionId, key: { id: p('readMessageId'), remoteJid: p('remoteJid') } };
						break;

					case 'presence.set': {
						const state = p('presenceState') as string;
						method = 'POST';
						endpoint = '/presence';
						body = { sessionId, state };
						if (state !== 'available' && state !== 'unavailable') body.to = p('presenceTo');
						break;
					}

					case 'session.getAll':
						endpoint = '/sessions';
						pick = 'sessions';
						break;
					case 'session.get':
						endpoint = `/sessions/${encodeURIComponent(sessionId)}`;
						pick = 'session';
						break;
					case 'session.create':
						method = 'POST';
						endpoint = '/sessions';
						body = { name: p('sessionName') };
						break;
					case 'session.getStatus':
						endpoint = `/sessions/${encodeURIComponent(sessionId)}/status`;
						break;
					case 'session.getQr':
						endpoint = `/sessions/${encodeURIComponent(sessionId)}/qr`;
						break;
					case 'session.connect':
					case 'session.disconnect':
					case 'session.restart':
						method = 'POST';
						endpoint = `/sessions/${encodeURIComponent(sessionId)}/${operation}`;
						break;
					case 'session.delete':
						method = 'DELETE';
						endpoint = `/sessions/${encodeURIComponent(sessionId)}`;
						break;
					case 'session.checkOnWhatsApp':
						endpoint = `/on-whatsapp/${encodeURIComponent(p('phone') as string)}`;
						qs = {};
						break;

					case 'contact.getAll': {
						endpoint = '/contacts';
						pick = 'contacts';
						const search = p('search') as string;
						if (search) qs.search = search;
						break;
					}
					case 'contact.get':
						endpoint = `/contacts/${encodeURIComponent(p('phone') as string)}`;
						pick = 'contact';
						break;
					case 'contact.getPicture':
						endpoint = `/contacts/${encodeURIComponent(p('phone') as string)}/picture`;
						break;
					case 'contact.update': {
						// PUT /contacts/:id sempre regrava notas e tags: busca o contato da
						// sessão primeiro pra manter o que não foi informado.
						const digits = (p('phone') as string).replace(/\D/g, '');
						const found = (await koneectApiRequest.call(this, 'GET', '/contacts', {
							qs: { search: digits, limit: 200 },
							sessionId,
						})) as { contacts?: IDataObject[] };
						const current = (found.contacts ?? []).find(
							(c) => c.phone === digits && c.session_id === sessionId,
						);
						if (!current) {
							throw new NodeOperationError(this.getNode(), `Contact ${digits} not found`, {
								itemIndex: i,
							});
						}
						const fields = p('updateFields', {}) as IDataObject;
						method = 'PUT';
						endpoint = `/contacts/${encodeURIComponent(current.id as string)}`;
						body = {
							notes: fields.notes ?? current.notes ?? '',
							tags:
								fields.tags === undefined ? (current.tags ?? []) : splitList(fields.tags as string),
						};
						if (fields.name !== undefined) body.name = fields.name;
						pick = 'contact';
						break;
					}
					case 'contact.create':
						method = 'POST';
						endpoint = '/contacts';
						body = { session_id: sessionId, name: p('name'), phone: p('phone') };
						pick = 'contact';
						break;
					case 'contact.block':
					case 'contact.unblock':
						method = 'POST';
						endpoint = `/contacts/${encodeURIComponent(p('phone') as string)}/${operation}`;
						break;

					case 'group.getAll':
						endpoint = '/groups';
						pick = 'groups';
						break;
					case 'group.getMetadata':
						endpoint = `/groups/${encodeURIComponent(p('groupJid') as string)}/metadata`;
						pick = 'group';
						break;
					case 'group.getParticipants':
						endpoint = `/groups/${encodeURIComponent(p('groupJid') as string)}/participants`;
						pick = 'participants';
						break;
					case 'group.create':
						method = 'POST';
						endpoint = '/groups';
						body = { name: p('groupName'), participants: splitList(p('participants') as string) };
						break;
					case 'group.addParticipants':
					case 'group.removeParticipants':
					case 'group.promoteParticipants':
					case 'group.demoteParticipants': {
						const action = operation.replace('Participants', '');
						method = 'POST';
						endpoint = `/groups/${encodeURIComponent(p('groupJid') as string)}/participants/${action}`;
						body = { participants: splitList(p('participants') as string) };
						break;
					}
					case 'group.getInviteLink':
						endpoint = `/groups/${encodeURIComponent(p('groupJid') as string)}/invite-link`;
						if (p('resetLink', false)) qs.reset = 'true';
						break;
					case 'group.leave':
						method = 'POST';
						endpoint = `/groups/${encodeURIComponent(p('groupJid') as string)}/leave`;
						break;
					case 'group.updateSettings':
						method = 'PUT';
						endpoint = `/groups/${encodeURIComponent(p('groupJid') as string)}/settings`;
						body = { subject: p('subject'), description: p('description') };
						break;
					case 'group.getInviteInfo':
						endpoint = `/group-invites/${encodeURIComponent(inviteCodeOf(p('inviteCode') as string))}`;
						pick = 'group';
						break;
					case 'group.acceptInvite':
						method = 'POST';
						endpoint = '/group-invites/accept';
						body = { code: inviteCodeOf(p('inviteCode') as string) };
						break;
					default:
						throw new NodeOperationError(
							this.getNode(),
							`Unsupported operation: ${resource}.${operation}`,
							{ itemIndex: i },
						);
				}

				// Contact "get all" paginates with limit/offset (max 200 per page).
				if (resource === 'contact' && operation === 'getAll') {
					const returnAll = p('returnAll', false) as boolean;
					const limit = returnAll ? 200 : Math.min(p('limit', 50) as number, 200);
					const rows: IDataObject[] = [];
					for (let offset = 0; ; offset += limit) {
						const page = (await koneectApiRequest.call(this, method, endpoint, {
							qs: { ...qs, limit, offset },
							sessionId,
						})) as { contacts?: IDataObject[]; total?: number };
						const batch = page.contacts ?? [];
						rows.push(...batch);
						if (!returnAll || batch.length < limit || rows.length >= (page.total ?? Infinity))
							break;
					}
					rows.forEach((r) => out.push({ json: r, pairedItem: { item: i } }));
					continue;
				}

				// A API de mensagens aceita no máximo 100 por página.
				if (resource === 'message' && operation === 'getAll') {
					const returnAll = p('returnAll', false) as boolean;
					const wanted = returnAll ? Infinity : (p('limit', 50) as number);
					const rows: IDataObject[] = [];
					while (rows.length < wanted) {
						const limit = Math.min(wanted - rows.length, 100);
						const page = (await koneectApiRequest.call(this, method, endpoint, {
							qs: { ...qs, limit, offset: rows.length },
							sessionId,
						})) as { messages?: IDataObject[] | null };
						const batch = page.messages ?? [];
						rows.push(...batch);
						if (batch.length < limit) break;
					}
					rows.forEach((r) => out.push({ json: r, pairedItem: { item: i } }));
					continue;
				}

				const response = (await koneectApiRequest.call(this, method, endpoint, {
					body,
					qs,
					sessionId: sessionId || undefined,
				})) as IDataObject;

				const data = pick && response[pick] !== undefined ? response[pick] : response;
				const rows = Array.isArray(data) ? data : [data];
				for (const row of rows) {
					out.push({ json: row as IDataObject, pairedItem: { item: i } });
				}
			} catch (error) {
				if (this.continueOnFail()) {
					out.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				if (error instanceof NodeOperationError) {
					throw new NodeOperationError(this.getNode(), error.message, { itemIndex: i });
				}
				throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
			}
		}

		return [out];
	}
}
