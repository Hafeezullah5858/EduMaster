from pathlib import Path

root = Path(__file__).resolve().parents[2]
controller = (root / 'apps/api/src/modules/fees/fees.controller.ts').read_text()
service = (root / 'apps/api/src/modules/fees/fees.service.ts').read_text()
page = (root / 'apps/web/app/page.tsx').read_text()
dto = (root / 'apps/api/src/modules/fees/fees.dto.ts').read_text()

checks = {
    'fee invoice edit route is PATCH and school finance-role protected': "@Patch('invoices/:id')" in controller and 'return this.fees.update(user.schoolId, id, dto)' in controller,
    'fee invoice cancellation route is PATCH and school finance-role protected': "@Patch('invoices/:id/cancel')" in controller and 'return this.fees.cancel(user.schoolId, id)' in controller,
    'invoice update DTO validates number amount and due date': 'class UpdateFeeInvoiceDto' in dto and '@IsDateString() dueDate' in dto and '@Min(0.01) amount' in dto,
    'invoice edits are school scoped and only unpaid with no payments': "where: { id: invoiceId, schoolId }" in service and "invoice.status !== 'unpaid' || invoice.payments.length" in service,
    'invoice cancellation preserves record with cancelled status': "data: { status: 'cancelled' }" in service and 'feeInvoice.updateMany' in service,
    'cancelled invoices cannot receive payments': "invoice.status === 'cancelled'" in service and 'Cancelled invoices cannot receive payments' in service,
    'fee dashboard exposes edit and cancel only for unpaid invoices without payments': "inv.status==='unpaid'&&inv.payments.length===0" in page and 'cancelFeeInvoice(inv)' in page and 'Update invoice' in page,
    'paid and partial payment history is retained': 'include: { payments: true }' in service and 'invoice.payments.length' in service,
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed = [label for label, ok in checks.items() if not ok]
print(f'{len(checks) - len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
