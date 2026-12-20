const { summarizePayments, validateNewPayment } = require('../../src/services/paymentService');

const OWNER_A = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const OWNER_B = 'bbbbbbbbbbbbbbbbbbbbbbbb';

describe('summarizePayments', () => {
  test('nets refunds, ignores voided, separates current owner from all owners', () => {
    const summary = summarizePayments(
      [
        { direction: 'received', kind: 'payment', amount: 2000 },
        { direction: 'received', kind: 'payment', amount: 1800.5 },
        { direction: 'received', kind: 'refund', amount: 300.25 },
        { direction: 'received', kind: 'payment', amount: 999, isVoided: true },
        { direction: 'paid', kind: 'payment', amount: 500, owner: OWNER_A }, // replaced owner (advance)
        { direction: 'paid', kind: 'payment', amount: 2500, owner: OWNER_B },
      ],
      OWNER_B
    );
    expect(summary).toEqual({ customerPaid: 3500.25, ownerPaid: 2500, ownerPaidAll: 3000 });
  });
});

describe('validateNewPayment', () => {
  const booking = (over = {}) => ({
    status: 'in_transit',
    customerPrice: 3800,
    ownerPrice: 3000,
    owner: OWNER_A,
    paymentSummary: { customerPaid: 1000, ownerPaid: 0 },
    ...over,
  });

  test('allows partial payments up to the outstanding amount', () => {
    expect(validateNewPayment(booking(), { direction: 'received', kind: 'payment', amount: 2800 })).toBeNull();
    expect(validateNewPayment(booking(), { direction: 'paid', kind: 'payment', amount: 1500 })).toBeNull();
  });

  test('rejects overpayment', () => {
    expect(validateNewPayment(booking(), { direction: 'received', kind: 'payment', amount: 2800.01 })).toMatch(/exceeds customer outstanding/);
    expect(validateNewPayment(booking(), { direction: 'paid', kind: 'payment', amount: 3000.01 })).toMatch(/exceeds owner outstanding/);
  });

  test('rejects payment when already settled', () => {
    const settled = booking({ paymentSummary: { customerPaid: 3800, ownerPaid: 3000 } });
    expect(validateNewPayment(settled, { direction: 'received', kind: 'payment', amount: 1 })).toMatch(/paid in full/);
    expect(validateNewPayment(settled, { direction: 'paid', kind: 'payment', amount: 1 })).toMatch(/paid in full/);
  });

  test('requires an assigned owner and owner price before paying an owner', () => {
    expect(validateNewPayment(booking({ owner: null }), { direction: 'paid', kind: 'payment', amount: 10 })).toMatch(/Assign a vehicle/);
    expect(validateNewPayment(booking({ ownerPrice: null }), { direction: 'paid', kind: 'payment', amount: 10 })).toMatch(/owner agreed price/);
  });

  test('refunds cannot exceed what was received', () => {
    expect(validateNewPayment(booking(), { direction: 'received', kind: 'refund', amount: 1000 })).toBeNull();
    expect(validateNewPayment(booking(), { direction: 'received', kind: 'refund', amount: 1000.01 })).toMatch(/Refund exceeds/);
  });

  test('cancelled bookings only accept refunds', () => {
    const cancelled = booking({ status: 'cancelled' });
    expect(validateNewPayment(cancelled, { direction: 'received', kind: 'payment', amount: 10 })).toMatch(/Only refunds/);
    expect(validateNewPayment(cancelled, { direction: 'received', kind: 'refund', amount: 500 })).toBeNull();
  });
});
