from pathlib import Path

root = Path(__file__).resolve().parents[2]
source = (root / 'apps/api/src/modules/fees/fees.service.ts').read_text()
checks = {
    'fee payment runs in a serializable transaction': "isolationLevel: 'Serializable'" in source,
    'payment transaction detects concurrent write conflicts': "error?.code === 'P2034'" in source,
    'concurrent fee payment returns retry response': 'Fee invoice changed during payment; please retry' in source,
    'balance is checked before recording payment': source.index('if (dto.amount > balance') < source.index('tx.feePayment.create'),
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed = [label for label, ok in checks.items() if not ok]
print(f'{len(checks) - len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
