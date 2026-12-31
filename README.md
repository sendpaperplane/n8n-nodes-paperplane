# @sendpaperplane/n8n-nodes-paperplane

This is the official n8n community node for [paperplane](https://sendpaperplane.com). It mails real USPS letters from an n8n workflow, from plain text or a PDF. A free sandbox lets you build and test a workflow without mailing anything.

[n8n](https://n8n.io) is a fair-code licensed workflow automation platform.

[Installation](#installation) · [Operations](#operations) · [Credentials](#credentials) · [Usage](#usage) · [Templates](#templates) · [Resources](#resources)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation. The package name is `@sendpaperplane/n8n-nodes-paperplane`.

## Operations

| Resource | Operation | What it does |
| --- | --- | --- |
| Letter | Quote | Prices a letter, checks both addresses, and returns a confirmation token. Free. |
| Letter | Send | Prints and mails the letter. **Spends money unless Sandbox is on.** |
| Letter | Get | Returns the status of a letter. Free. |
| Letter | Cancel | Cancels a letter that has not gone to print. |
| Letter | Suggest Mail Class | Recommends First-Class or Certified Mail from the text. Free. |
| Document | Upload | Uploads a PDF from the workflow and returns its upload key. Free. |
| Credit | Get Balance | Returns what is left on your credit code. Free. |

Letters go to US addresses by First-Class, Priority, Certified Mail, or Certified Mail with an electronic return receipt.

## Credentials

The paperplane API needs no account or API key. The credential holds one optional value, a **credit code**, which pays for live letters.

- **With a credit code**, live letters are paid from its balance, so a workflow can run unattended. Buy one at [sendpaperplane.com/credits](https://sendpaperplane.com/credits).
- **Without one**, sandbox letters work, and each live letter returns a `payment_url`. The letter is mailed after a person pays there.

Prices are at [sendpaperplane.com/pricing](https://sendpaperplane.com/pricing).

## Usage

### Quote first, then send

1. Add a **Letter: Quote** step with both addresses and the content.
2. Add a **Letter: Send** step with the same values, and set **Confirmation Token** to `{{ $json.confirmation_token }}`.

The token covers the addresses, content, mail class, options and price. If any of them changed after the quote, the send is refused and nothing is mailed. A token works for one letter and expires after 30 minutes.

### Sandbox

**Sandbox** is on by default in the Send step. The whole flow runs, but nothing is printed, mailed or charged. Turn it off to mail real letters.

### Address warnings

Quote and Send check the recipient and return addresses. If one has a problem, such as a missing apartment number, the output has an `address_warnings` list and n8n shows the same lines above the output. Show them to the sender before they pay.

### Avoid mailing twice

Set **Additional Options → Idempotency Key** to a value that is unique for each letter in the workflow, such as `{{ $json.invoiceId }}`. If n8n runs the step again with the same key, you get the first order back and nothing more is mailed.

### Results

- `status: "ok"`: the letter was accepted.
- `status: "action_required"`: the letter waits for payment at `payment_url`.
- A refused letter fails the step, with the reason and what to do next.

### AI agents

The node can be used as an AI agent tool. Leave Sandbox on until you trust the workflow, and keep a person's approval before Send.

## Templates

The [`templates`](https://github.com/sendpaperplane/n8n-nodes-paperplane/tree/main/templates) folder has four workflows to import, all with Sandbox on: a Certified letter for a new CRM deal, an invoice PDF, a failed-payment letter, and a Google Sheets mail merge.

## Compatibility

Built with n8n node API version 1. Tested with n8n 2.50.

## Resources

- [paperplane documentation](https://sendpaperplane.com/docs)
- [Paying with credits](https://sendpaperplane.com/docs/guides/credits)
- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- Help: help@sendpaperplane.com

## License

[MIT](LICENSE)
