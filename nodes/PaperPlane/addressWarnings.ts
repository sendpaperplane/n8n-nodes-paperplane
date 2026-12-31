/** The address-check result as the API returns it (`address_checks` on quotes and orders). */
export interface AddressCheck {
	status: 'ok' | 'suggested' | 'unverified' | 'unchecked'
	message: string
	issues?: string[]
	suggestion?: { line1: string; line2?: string; city: string; state: string; zip: string }
}

export interface AddressChecks {
	to?: AddressCheck
	from?: AddressCheck
}

/**
 * One plain line per address that is not `ok`, for the sender to read before
 * paying. A warning never blocks an order; the API's `message` is shown verbatim.
 */
export function addressWarnings(checks?: AddressChecks): string[] {
	const warnings: string[] = []
	if (checks?.from && checks.from.status !== 'ok') warnings.push(`Return address: ${checks.from.message}`)
	if (checks?.to && checks.to.status !== 'ok') {
		const s = checks.to.suggestion
		const suggested = s ? ` Suggested: ${[s.line1, s.line2, s.city].filter(Boolean).join(', ')}, ${s.state} ${s.zip}` : ''
		warnings.push(`Recipient address: ${checks.to.message}${suggested}`)
	}
	return warnings
}
