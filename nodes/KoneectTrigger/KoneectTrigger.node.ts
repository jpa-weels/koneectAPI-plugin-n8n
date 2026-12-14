import { createHmac, randomBytes, timingSafeEqual } from 'crypto';

import type {
	IDataObject,
	IHookFunctions,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { getSessions } from '../Koneect/listSearch/getSessions';
import { sessionIdSelect } from '../Koneect/shared/descriptions';
import { koneectApiRequest } from '../Koneect/shared/transport';

const eventOptions = [
	{ name: 'Connection Update', value: 'CONNECTION_UPDATE' },
	{ name: 'Group Participants Update', value: 'GROUP_PARTICIPANTS_UPDATE' },
	{ name: 'Groups Update', value: 'GROUPS_UPDATE' },
	{ name: 'Groups Upsert', value: 'GROUPS_UPSERT' },
	{ name: 'Contacts Upsert', value: 'CONTACTS_UPSERT' },
	{ name: 'Message Received (Upsert)', value: 'MESSAGES_UPSERT' },
	{ name: 'Messages Delete', value: 'MESSAGES_DELETE' },
	{ name: 'Messages Update (Status/Read)', value: 'MESSAGES_UPDATE' },
	{ name: 'QR Code Updated', value: 'QRCODE_UPDATED' },
	{ name: 'Session Status', value: 'SESSION_STATUS' },
];

function selectedEvents(this: IHookFunctions | IWebhookFunctions): string[] {
	return this.getNodeParameter('events', []) as string[];
}

function selectedSession(this: IHookFunctions | IWebhookFunctions): string {
	return this.getNodeParameter('sessionId', '', { extractValue: true }) as string;
}

export class KoneectTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Koneect Trigger',
		name: 'koneectTrigger',
		icon: 'file:../../icons/koneect.svg',
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["events"].join(", ")}}',
		description: 'Starts a workflow when Koneect receives WhatsApp events',
		defaults: { name: 'Koneect Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'koneectApi', required: true }],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				...sessionIdSelect,
				description: 'Only receive events from this session',
			},
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				options: eventOptions,
				default: ['MESSAGES_UPSERT'],
				required: true,
			},
			{
				displayName: 'Ignore Group Messages',
				name: 'ignoreGroups',
				type: 'boolean',
				default: false,
			},
		],
	};

	methods = { listSearch: { getSessions } };

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const staticData = this.getWorkflowStaticData('node');
				const webhookUrl = this.getNodeWebhookUrl('default');
				if (!staticData.webhookId) return false;

				const response = (await koneectApiRequest.call(this, 'GET', '/webhooks')) as {
					webhooks?: IDataObject[];
				};
				const existing = (response.webhooks ?? []).find((w) => w.id === staticData.webhookId);
				return Boolean(existing && existing.url === webhookUrl);
			},

			async create(this: IHookFunctions): Promise<boolean> {
				const staticData = this.getWorkflowStaticData('node');
				const events = selectedEvents.call(this);
				const sessionId = selectedSession.call(this);
				if (!sessionId) {
					throw new NodeOperationError(this.getNode(), 'Select a session in the Koneect Trigger');
				}
				const secret = randomBytes(24).toString('hex');

				const response = (await koneectApiRequest.call(this, 'POST', '/webhooks', {
					body: {
						name: `n8n: ${this.getNode().name}`,
						url: this.getNodeWebhookUrl('default') as string,
						events,
						session_ids: [sessionId],
						secret,
						enabled: true,
						ignore_groups: this.getNodeParameter('ignoreGroups', false) as boolean,
						notify_session_status: events.includes('SESSION_STATUS'),
					},
				})) as { webhook?: { id?: string } };

				if (!response.webhook?.id) return false;
				staticData.webhookId = response.webhook.id;
				staticData.secret = secret;
				return true;
			},

			async delete(this: IHookFunctions): Promise<boolean> {
				const staticData = this.getWorkflowStaticData('node');
				if (staticData.webhookId) {
					try {
						await koneectApiRequest.call(this, 'DELETE', `/webhooks/${staticData.webhookId}`);
					} catch (error) {
						this.logger.warn(`Koneect: failed to delete webhook: ${(error as Error).message}`);
						return false;
					}
				}
				delete staticData.webhookId;
				delete staticData.secret;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const req = this.getRequestObject();
		const res = this.getResponseObject();
		const staticData = this.getWorkflowStaticData('node');
		const secret = staticData.secret as string | undefined;

		if (secret) {
			const received = String(this.getHeaderData()['x-koneect-signature'] ?? '');
			const rawBody = (req as unknown as { rawBody?: Buffer }).rawBody;
			const expected = `sha256=${createHmac('sha256', secret)
				.update(rawBody ?? Buffer.from(JSON.stringify(req.body)))
				.digest('hex')}`;
			const a = Buffer.from(received);
			const b = Buffer.from(expected);
			if (a.length !== b.length || !timingSafeEqual(a, b)) {
				res.status(401).send('Invalid webhook signature');
				return { noWebhookResponse: true };
			}
		}

		return { workflowData: [this.helpers.returnJsonArray(this.getBodyData())] };
	}
}
