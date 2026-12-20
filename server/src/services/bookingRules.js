/**
 * Booking lifecycle rules (pure, unit-tested).
 *
 *   pending -> assigned -> picked_up -> in_transit -> delivered
 *   pending | assigned -> cancelled
 *   assigned -> assigned           (re-assignment to another vehicle)
 *   picked_up -> delivered         (short trips can skip "in transit")
 */
const TRANSITIONS = {
  pending: ['assigned', 'cancelled'],
  assigned: ['assigned', 'picked_up', 'cancelled'],
  picked_up: ['in_transit', 'delivered'],
  in_transit: ['delivered'],
  delivered: [],
  cancelled: [],
};

const STATUS_LABELS = {
  pending: 'Pending',
  assigned: 'Assigned',
  picked_up: 'Picked Up',
  in_transit: 'In Transit',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const ACTIVE_STATUSES = ['assigned', 'picked_up', 'in_transit'];
const OPEN_STATUSES = ['pending', ...ACTIVE_STATUSES];
const EDITABLE_STATUSES = ['pending', 'assigned'];

function canTransition(from, to) {
  return (TRANSITIONS[from] || []).includes(to);
}

function transitionError(from, to) {
  return `Cannot change booking from "${STATUS_LABELS[from] || from}" to "${STATUS_LABELS[to] || to}"`;
}

module.exports = { TRANSITIONS, STATUS_LABELS, ACTIVE_STATUSES, OPEN_STATUSES, EDITABLE_STATUSES, canTransition, transitionError };
