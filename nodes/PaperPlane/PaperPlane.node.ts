import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow'
import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestOptions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow'
import { addressWarnings, type AddressChecks } from './addressWarnings'

const BASE_URL = 'https://sendpaperplane.com'

/**
 * Quote and Send take the same fields on purpose. The confirmation token binds
 * the addresses, the content and the print options, so both steps must match.
 */
const QUOTE_AND_SEND = { resource: ['letter'], operation: ['quote', 'send'] }

/**
 * paperplane: real USPS mail from an n8n workflow.
 *
 * Send a Letter spends money and mails a physical object once Sandbox is off.
 * The recommended shape is Quote, then Send, with the quote's
 * confirmation_token passed to the send.
 */
export class PaperPlane implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'paperplane',
		name: 'paperPlane',
		icon: { light: 'file:paperplane.svg', dark: 'file:paperplane.dark.svg' },
		group: ['output'],
		version: 1,
		subtitle: '={{ $parameter["operation"] + ": " + $parameter["resource"] }}',
		description: 'Mail real USPS letters from text or a PDF',
		defaults: { name: 'paperplane' },
		usableAsTool: true,
		// n8n.io reads categories from here and ignores the .node.json of a verified node. Keep both the same.
		codex: {
			categories: ['Communication'],
			alias: ['mail', 'letter', 'post', 'postal', 'USPS', 'certified mail', 'print'],
			resources: {
				credentialDocumentation: [{ url: 'https://sendpaperplane.com/docs/guides/credits' }],
				primaryDocumentation: [{ url: 'https://sendpaperplane.com/integrations/n8n' }],
			},
		},
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'paperPlaneApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Credit', value: 'credit' },
					{ name: 'Document', value: 'document' },
					{ name: 'Letter', value: 'letter' },
				],
				default: 'letter',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['letter'] } },
				options: [
					{
						name: 'Cancel',
						value: 'cancel',
						action: 'Cancel a letter',
						description: 'Cancel a letter that has not gone to print. Needs the cancel token that Send returned.',
					},
					{
						name: 'Get',
						value: 'get',
						action: 'Get a letter',
						description: 'Get the status of a letter. Free. Final statuses are delivered, refused, canceled and failed.',
					},
					{
						name: 'Quote',
						value: 'quote',
						action: 'Quote a letter',
						description:
							'Price a letter, check both addresses and get the confirmation token for one send. Free, and creates nothing. Show address_warnings to the sender before they pay.',
					},
					{
						name: 'Send',
						value: 'send',
						action: 'Send a letter',
						description:
							'Send a letter. This spends money and mails a physical object unless Sandbox is on. Pass the confirmation token from a Quote step. Show address_warnings to the sender.',
					},
					{
						name: 'Suggest Mail Class',
						value: 'suggestClass',
						action: 'Suggest a mail class',
						description: 'Recommend First-Class or Certified Mail from the text of a letter. Free.',
					},
				],
				default: 'quote',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['document'] } },
				options: [
					{
						name: 'Upload',
						value: 'upload',
						action: 'Upload a document',
						description: 'Upload a PDF from this workflow and get the upload key for Quote and Send. Free.',
					},
				],
				default: 'upload',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['credit'] } },
				options: [
					{
						name: 'Get Balance',
						value: 'getBalance',
						action: 'Get the credit balance',
						description: 'Get what is left on the credit code in the credential. Free.',
					},
				],
				default: 'getBalance',
			},

			{
				displayName: 'Sandbox',
				name: 'sandbox',
				type: 'boolean',
				displayOptions: { show: { resource: ['letter'], operation: ['send'] } },
				default: true,
				required: true,
				description:
					'Whether to simulate the send. Nothing is printed, mailed or charged. Turn off to mail real letters.',
			},
			{
				displayName: 'Confirmation Token',
				name: 'confirmationToken',
				type: 'string',
				typeOptions: { password: true },
				displayOptions: { show: { resource: ['letter'], operation: ['send'] } },
				default: '',
				placeholder: 'e.g. {{ $json.confirmation_token }}',
				description:
					'The confirmation_token from a Quote step with the same details. If anything changed since the quote, the send is refused. A token works for one letter and expires after 30 minutes.',
			},
			{
				displayName: 'Mail Class',
				name: 'mailClass',
				type: 'options',
				displayOptions: { show: QUOTE_AND_SEND },
				options: [
					{ name: 'Certified Mail', value: 'certified', description: 'Proof of mailing, with tracking' },
					{
						name: 'Certified Mail + Return Receipt',
						value: 'certified_err',
						description: 'Proof of mailing and an electronic proof of delivery',
					},
					{ name: 'First-Class', value: 'first_class', description: 'Everyday mail' },
					{ name: 'Priority Mail', value: 'priority', description: 'Faster, with tracking' },
				],
				default: 'first_class',
				required: true,
			},
			{
				displayName: 'Recipient Name',
				name: 'toName',
				type: 'string',
				displayOptions: { show: QUOTE_AND_SEND },
				default: '',
				required: true,
			},
			{
				displayName: 'Recipient Street',
				name: 'toLine1',
				type: 'string',
				displayOptions: { show: QUOTE_AND_SEND },
				default: '',
				required: true,
			},
			{
				displayName: 'Recipient Street Line 2',
				name: 'toLine2',
				type: 'string',
				displayOptions: { show: QUOTE_AND_SEND },
				default: '',
			},
			{
				displayName: 'Recipient City',
				name: 'toCity',
				type: 'string',
				displayOptions: { show: QUOTE_AND_SEND },
				default: '',
				required: true,
			},
			{
				displayName: 'Recipient State',
				name: 'toState',
				type: 'string',
				displayOptions: { show: QUOTE_AND_SEND },
				default: '',
				required: true,
				placeholder: 'CA',
				description: 'Two-letter state code',
			},
			{
				displayName: 'Recipient ZIP',
				name: 'toZip',
				type: 'string',
				displayOptions: { show: QUOTE_AND_SEND },
				default: '',
				required: true,
				placeholder: '94103',
				description: '5-digit ZIP or ZIP+4',
			},
			{
				displayName: 'Sender Name',
				name: 'fromName',
				type: 'string',
				displayOptions: { show: QUOTE_AND_SEND },
				default: '',
				required: true,
			},
			{
				displayName: 'Sender Street',
				name: 'fromLine1',
				type: 'string',
				displayOptions: { show: QUOTE_AND_SEND },
				default: '',
				required: true,
			},
			{
				displayName: 'Sender Street Line 2',
				name: 'fromLine2',
				type: 'string',
				displayOptions: { show: QUOTE_AND_SEND },
				default: '',
			},
			{
				displayName: 'Sender City',
				name: 'fromCity',
				type: 'string',
				displayOptions: { show: QUOTE_AND_SEND },
				default: '',
				required: true,
			},
			{
				displayName: 'Sender State',
				name: 'fromState',
				type: 'string',
				displayOptions: { show: QUOTE_AND_SEND },
				default: '',
				required: true,
				placeholder: 'CA',
				description: 'Two-letter state code',
			},
			{
				displayName: 'Sender ZIP',
				name: 'fromZip',
				type: 'string',
				displayOptions: { show: QUOTE_AND_SEND },
				default: '',
				required: true,
				placeholder: '94103',
				description: '5-digit ZIP or ZIP+4',
			},
			{
				displayName: 'Content Source',
				name: 'contentSource',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: QUOTE_AND_SEND },
				options: [
					{ name: 'Letter Text', value: 'text', description: 'Typeset plain text into a letter' },
					{ name: 'PDF URL', value: 'pdfUrl', description: 'Print a PDF from an https address' },
					{ name: 'Upload Key', value: 'uploadKey', description: 'Print a PDF from an Upload step' },
				],
				default: 'text',
				required: true,
			},
			{
				displayName: 'Letter Text',
				name: 'text',
				type: 'string',
				typeOptions: { rows: 8 },
				displayOptions: { show: { ...QUOTE_AND_SEND, contentSource: ['text'] } },
				default: '',
				required: true,
			},
			{
				displayName: 'PDF URL',
				name: 'pdfUrl',
				type: 'string',
				displayOptions: { show: { ...QUOTE_AND_SEND, contentSource: ['pdfUrl'] } },
				default: '',
				required: true,
				placeholder: 'e.g. https://example.com/letter.pdf',
				description: 'Address of the PDF to print, up to 12 pages',
			},
			{
				displayName: 'Upload Key',
				name: 'uploadKey',
				type: 'string',
				displayOptions: { show: { ...QUOTE_AND_SEND, contentSource: ['uploadKey'] } },
				default: '',
				required: true,
				placeholder: 'e.g. {{ $json.upload_key }}',
				description: 'The upload_key from a Document: Upload step',
			},
			{
				displayName: 'Page Count',
				name: 'pageCount',
				type: 'number',
				displayOptions: { show: { resource: ['letter'], operation: ['quote'] } },
				typeOptions: { minValue: 1, maxValue: 12 },
				default: 1,
				required: true,
				description: 'Number of printed pages, 1 to 12. It sets the price of the quote.',
			},
			{
				displayName: 'Additional Options',
				name: 'additionalOptions',
				type: 'collection',
				placeholder: 'Add option',
				displayOptions: { show: QUOTE_AND_SEND },
				default: {},
				options: [
					{
						displayName: 'Color Printing',
						name: 'color',
						type: 'boolean',
						default: false,
						description: 'Whether to print in color. Costs extra. Use the same value in Quote and Send.',
					},
					{
						displayName: 'Font',
						name: 'font',
						type: 'options',
						displayOptions: { show: { '/operation': ['send'], '/contentSource': ['text'] } },
						options: [
							{ name: 'Handwritten (Casual)', value: 'handwritten_casual' },
							{ name: 'Handwritten (Neat)', value: 'handwritten_neat' },
							{ name: 'Serif', value: 'serif' },
							{ name: 'Typed', value: 'typed' },
							{ name: 'Typewriter', value: 'typewriter' },
						],
						default: 'typed',
					},
					{
						displayName: 'Idempotency Key',
						name: 'idempotencyKey',
						type: 'string',
						default: '',
						displayOptions: { show: { '/operation': ['send'] } },
						description:
							'A value that is unique for each letter in this workflow, such as an invoice ID. A retry with the same key returns the first order and does not mail again.',
					},
					{
						displayName: 'Mailing Updates',
						name: 'tracking',
						type: 'boolean',
						default: false,
						description:
							'Whether to email an update at each USPS scan. First-Class only, costs extra, and has no tracking number. Use the same value in Quote and Send.',
					},
					{
						displayName: 'Receipt Email',
						name: 'email',
						type: 'string',
						default: '',
						placeholder: 'name@email.com',
						displayOptions: { show: { '/operation': ['send'] } },
						description: 'Gets the receipt and status emails, and the payment link if there is no credit code',
					},
				],
			},

			{
				displayName: 'Order ID',
				name: 'orderId',
				type: 'string',
				displayOptions: { show: { resource: ['letter'], operation: ['get', 'cancel'] } },
				default: '',
				required: true,
				placeholder: 'e.g. ord_1a2b3c4d5e6f7a8b',
				description: 'The order ID that Send returned',
			},
			{
				displayName: 'Cancel Token',
				name: 'cancelToken',
				type: 'string',
				typeOptions: { password: true },
				displayOptions: { show: { resource: ['letter'], operation: ['cancel'] } },
				default: '',
				required: true,
				placeholder: 'e.g. {{ $json.capability.cancel_token }}',
				description: 'The cancel token that Send returned',
			},
			{
				displayName: 'Letter Text',
				name: 'text',
				type: 'string',
				typeOptions: { rows: 6 },
				displayOptions: { show: { resource: ['letter'], operation: ['suggestClass'] } },
				default: '',
				required: true,
			},
			{
				displayName: 'Input Binary Field',
				name: 'binaryPropertyName',
				type: 'string',
				displayOptions: { show: { resource: ['document'], operation: ['upload'] } },
				default: 'data',
				required: true,
				hint: 'The name of the input field containing the PDF',
			},
		],
	}

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData()
		const returnData: INodeExecutionData[] = []

		for (let i = 0; i < items.length; i++) {
			try {
				const operation = this.getNodeParameter('operation', i) as string
				const response = await run(this, i, operation)

				if (operation === 'quote' || operation === 'send') {
					const warnings = addressWarnings(response.address_checks as AddressChecks | undefined)
					if (warnings.length > 0) {
						response.address_warnings = warnings
						this.addExecutionHints(
							...warnings.map(message => ({ message, type: 'warning' as const, location: 'outputPane' as const })),
						)
					}
				}

				returnData.push(
					...this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(response), {
						itemData: { item: i },
					}),
				)
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: (error as Error).message }, pairedItem: { item: i } })
					continue
				}
				// n8n hands back an error of the same class as it is, so the API's reason survives.
				if (error instanceof NodeApiError) {
					throw new NodeApiError(this.getNode(), error as unknown as JsonObject, { itemIndex: i })
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i })
			}
		}

		return [returnData]
	}
}

async function run(ctx: IExecuteFunctions, i: number, operation: string): Promise<IDataObject> {
	switch (operation) {
		case 'quote':
			return apiRequest(ctx, i, 'POST', '/v1/quotes', {
				...letterBody(ctx, i),
				page_count: ctx.getNodeParameter('pageCount', i) as number,
			})
		case 'send':
			return sendLetter(ctx, i)
		case 'get':
			return apiRequest(ctx, i, 'GET', `/v1/orders/${pathParam(ctx, i, 'orderId')}`)
		case 'cancel':
			return apiRequest(ctx, i, 'DELETE', `/v1/orders/${pathParam(ctx, i, 'orderId')}`, undefined, {
				'X-Capability-Token': ctx.getNodeParameter('cancelToken', i) as string,
			})
		case 'suggestClass':
			return apiRequest(ctx, i, 'POST', '/v1/suggest-class', { text: ctx.getNodeParameter('text', i) as string })
		case 'upload':
			return uploadDocument(ctx, i)
		case 'getBalance': {
			const code = await creditCode(ctx, i)
			if (!code) {
				throw new NodeOperationError(ctx.getNode(), 'The paperplane credential has no credit code', {
					itemIndex: i,
					description: 'Add a prepaid credit code to the credential, then run this step again.',
				})
			}
			return apiRequest(ctx, i, 'GET', `/v1/credits/${encodeURIComponent(code)}`)
		}
		default:
			throw new NodeOperationError(ctx.getNode(), `Unknown operation: ${operation}`, { itemIndex: i })
	}
}

/** The fields that Quote and Send share, and that the confirmation token binds. */
function letterBody(ctx: IExecuteFunctions, i: number): IDataObject {
	const get = (name: string) => ctx.getNodeParameter(name, i, '') as string
	const address = (prefix: string): IDataObject => ({
		name: get(`${prefix}Name`),
		line1: get(`${prefix}Line1`),
		...(get(`${prefix}Line2`) ? { line2: get(`${prefix}Line2`) } : {}),
		city: get(`${prefix}City`),
		state: get(`${prefix}State`),
		zip: get(`${prefix}Zip`),
	})
	const options = ctx.getNodeParameter('additionalOptions', i, {}) as IDataObject
	const content: Record<string, IDataObject> = {
		text: { text: get('text') },
		pdfUrl: { pdf_url: get('pdfUrl') },
		uploadKey: { upload_key: get('uploadKey') },
	}
	return {
		mail_class: get('mailClass'),
		color: options.color === true,
		tracking: options.tracking === true,
		to: address('to'),
		from: address('from'),
		...content[get('contentSource')],
	}
}

/**
 * n8n Cloud customers share outgoing addresses, and the API scopes keys by
 * caller. The workflow ID keeps "row-2" here apart from "row-2" elsewhere.
 */
function idempotencyKey(ctx: IExecuteFunctions, key: string): string {
	return `n8n-${ctx.getWorkflow().id ?? 'unsaved'}-${key}`
}

async function sendLetter(ctx: IExecuteFunctions, i: number): Promise<IDataObject> {
	const options = ctx.getNodeParameter('additionalOptions', i, {}) as IDataObject
	const token = ctx.getNodeParameter('confirmationToken', i, '') as string
	const sandbox = ctx.getNodeParameter('sandbox', i) as boolean
	const code = await creditCode(ctx, i)

	const response = await apiRequest(
		ctx,
		i,
		'POST',
		'/v1/orders',
		{
			...letterBody(ctx, i),
			sandbox,
			...(token ? { confirmation_token: token } : {}),
			...(code && !sandbox ? { credit_code: code } : {}),
			...(options.email ? { email: options.email } : {}),
			...(options.font && ctx.getNodeParameter('contentSource', i) === 'text' ? { font: options.font } : {}),
		},
		options.idempotencyKey ? { 'Idempotency-Key': idempotencyKey(ctx, options.idempotencyKey as string) } : undefined,
	)

	// The API answers 201 for an order that screening or the printer refused.
	// Its top-level status is "failed" then, and the workflow must stop.
	if (response.status === 'failed') {
		throw new NodeApiError(ctx.getNode(), response as unknown as JsonObject, {
			itemIndex: i,
			message: typeof response.reason === 'string' ? response.reason : 'The letter was not accepted',
			description: Array.isArray(response.next) ? (response.next as string[]).join(' ') : undefined,
		})
	}
	return response
}

/** Get an upload ticket, then PUT the file to the address on the ticket. */
async function uploadDocument(ctx: IExecuteFunctions, i: number): Promise<IDataObject> {
	const buffer = await ctx.helpers.getBinaryDataBuffer(i, ctx.getNodeParameter('binaryPropertyName', i) as string)
	const ticket = await apiRequest(ctx, i, 'POST', '/v1/uploads')
	await ctx.helpers.httpRequest({
		method: (ticket.method as IHttpRequestOptions['method']) ?? 'PUT',
		url: new URL(ticket.upload_url as string, BASE_URL).toString(),
		headers: ticket.headers as IDataObject,
		body: buffer,
	})
	return { status: 'ok', upload_key: ticket.upload_key }
}

async function creditCode(ctx: IExecuteFunctions, i: number): Promise<string> {
	const credentials = await ctx.getCredentials('paperPlaneApi', i)
	return ((credentials.creditCode as string | undefined) ?? '').trim()
}

function pathParam(ctx: IExecuteFunctions, i: number, name: string): string {
	return encodeURIComponent(ctx.getNodeParameter(name, i) as string)
}

async function apiRequest(
	ctx: IExecuteFunctions,
	itemIndex: number,
	method: IHttpRequestOptions['method'],
	path: string,
	body?: IDataObject,
	headers?: IDataObject,
): Promise<IDataObject> {
	try {
		return (await ctx.helpers.httpRequest({
			method,
			url: `${BASE_URL}${path}`,
			...(body ? { body } : {}),
			...(headers ? { headers } : {}),
			json: true,
		})) as IDataObject
	} catch (error) {
		throw apiError(ctx, itemIndex, error)
	}
}

/** Show the API's own reason and next step instead of "status code 422". */
function apiError(ctx: IExecuteFunctions, itemIndex: number, error: unknown): NodeApiError {
	const { response } = error as { response?: { status?: number; data?: IDataObject } }
	const body = response?.data
	if (typeof body?.reason !== 'string') return new NodeApiError(ctx.getNode(), error as JsonObject, { itemIndex })
	// Passes the API body, not the error: from an error with a response, n8n
	// overwrites the description with the message.
	return new NodeApiError(ctx.getNode(), { code: body.code, reason: body.reason } as JsonObject, {
		itemIndex,
		httpCode: String(response?.status ?? ''),
		message: body.reason,
		description: Array.isArray(body.next) ? (body.next as string[]).join(' ') : undefined,
	})
}
