# Workflow templates

Import a file in n8n with **Workflows → Import from File**. Every template has Sandbox on, so nothing is mailed or charged until you turn it off.

| Template | What it does |
| --- | --- |
| [New CRM deal](./certified-letter-on-new-crm-deal.json) | Mails a Certified welcome letter when a deal closes. |
| [Invoice PDF](./invoice-pdf-to-mailed-letter.json) | Downloads an invoice PDF, uploads it and mails it First-Class. |
| [Failed payment](./failed-payment-dunning-letter.json) | Mails a Certified letter after repeated failed payments. |
| [Google Sheets mail merge](./google-sheets-mail-merge.json) | Mails one letter per row, and marks each row so it is not mailed again. |

After the import:

1. Select or create a paperplane credential.
2. Replace the placeholder webhook path or sheet ID.
3. Replace the sender address with yours.
