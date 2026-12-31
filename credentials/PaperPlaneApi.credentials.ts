import type { ICredentialTestRequest, ICredentialType, Icon, INodeProperties } from 'n8n-workflow'

/**
 * The API is keyless. The credential holds the prepaid credit code that pays
 * for live letters. It may stay empty: sandbox letters are free, and a live
 * letter without a code returns a payment link for a person to open.
 */
export class PaperPlaneApi implements ICredentialType {
	name = 'paperPlaneApi'

	displayName = 'Paperplane API'

	icon: Icon = {
		light: 'file:../nodes/PaperPlane/paperplane.svg',
		dark: 'file:../nodes/PaperPlane/paperplane.dark.svg',
	}

	documentationUrl = 'https://sendpaperplane.com/docs/guides/credits'

	properties: INodeProperties[] = [
		{
			displayName: 'Credit Code',
			name: 'creditCode',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			placeholder: 'pp-xxxx-xxxx-xxxx',
			description:
				'Prepaid credit code that pays for live letters. Buy one at sendpaperplane.com/credits. Leave empty to use the free sandbox, or to get a payment link for each live letter.',
		},
	]

	// With a code, look up its balance, so a wrong code fails here. Without one,
	// check that the API answers. Both are free and read-only.
	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://sendpaperplane.com',
			url: '={{ $credentials.creditCode ? "/v1/credits/" + encodeURIComponent($credentials.creditCode) : "/v1/stats" }}',
			method: 'GET',
		},
	}
}
