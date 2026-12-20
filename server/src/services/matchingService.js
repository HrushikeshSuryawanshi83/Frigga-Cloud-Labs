/**
 * Rule-based vehicle recommendation engine (deliberately not "AI").
 *
 * Hard filters (vehicle is excluded if any fails):
 *   - vehicle availability === 'available' and owner is active
 *   - capacity >= max(parcel weight, required minimum capacity)
 *   - vehicle type matches the booking requirement (when one is specified)
 *
 * Soft scoring (0-100), each rule adds points and a human-readable reason:
 *   - Vehicle currently at pickup city                     +35
 *   - Vehicle preferred route covers pickup -> destination +30 (one end only +10)
 *   - Owner preferred route covers pickup -> destination   +15 (one end only +5)
 *   - Capacity fit (less wasted capacity = better)          up to +20
 */
const Vehicle = require('../models/Vehicle');
const { placesMatch } = require('../utils/text');

const WEIGHTS = { location: 35, vehicleRoute: 30, vehicleRoutePartial: 10, ownerRoute: 15, ownerRoutePartial: 5, capacity: 20 };

function requiredCapacity(booking) {
  return Math.max(Number(booking.parcel?.weightKg) || 0, Number(booking.vehicleRequirement?.minCapacityKg) || 0);
}

function routeScore(routes = [], from, to) {
  let full = false;
  let partial = false;
  for (const r of routes) {
    const fromOk = placesMatch(r.from, from) || placesMatch(r.to, from); // routes work both ways
    const toOk = placesMatch(r.to, to) || placesMatch(r.from, to);
    if (fromOk && toOk) full = true;
    else if (fromOk || toOk) partial = true;
  }
  return full ? 'full' : partial ? 'partial' : 'none';
}

/** Pure function: evaluate one vehicle (with populated owner) against a booking. */
function scoreVehicle(vehicle, booking) {
  const reasons = [];
  const rejections = [];
  const need = requiredCapacity(booking);
  const requiredType = booking.vehicleRequirement?.vehicleType || null;
  const from = booking.pickup?.city;
  const to = booking.destination?.city;

  if (vehicle.availability !== 'available') rejections.push(`Vehicle is ${vehicle.availability}`);
  if (vehicle.owner && vehicle.owner.isActive === false) rejections.push('Owner is inactive');
  if (need > 0 && vehicle.capacityKg < need) rejections.push(`Capacity ${vehicle.capacityKg} kg < required ${need} kg`);
  if (requiredType && vehicle.vehicleType !== requiredType) rejections.push(`Type ${vehicle.vehicleType} does not match required ${requiredType}`);

  let score = 0;
  if (placesMatch(vehicle.currentLocation, from)) {
    score += WEIGHTS.location;
    reasons.push(`Currently at pickup city (${vehicle.currentLocation})`);
  }

  const vRoute = routeScore(vehicle.preferredRoutes, from, to);
  if (vRoute === 'full') {
    score += WEIGHTS.vehicleRoute;
    reasons.push('Vehicle regularly runs this route');
  } else if (vRoute === 'partial') {
    score += WEIGHTS.vehicleRoutePartial;
    reasons.push('Vehicle route covers pickup or destination');
  }

  const oRoute = routeScore(vehicle.owner?.preferredRoutes, from, to);
  if (oRoute === 'full') {
    score += WEIGHTS.ownerRoute;
    reasons.push("Matches owner's preferred route");
  } else if (oRoute === 'partial') {
    score += WEIGHTS.ownerRoutePartial;
    reasons.push("Owner's route covers pickup or destination");
  }

  if (vehicle.capacityKg > 0) {
    const base = need > 0 ? need : vehicle.capacityKg;
    const utilisation = Math.min(1, base / vehicle.capacityKg); // 1 = perfect fit
    const capPoints = Math.round(WEIGHTS.capacity * utilisation);
    score += capPoints;
    if (need > 0) reasons.push(`Uses ${Math.round(utilisation * 100)}% of ${vehicle.capacityKg} kg capacity`);
  }

  if (requiredType && vehicle.vehicleType === requiredType) reasons.push(`Required type: ${requiredType}`);

  return { eligible: rejections.length === 0, score: Math.min(100, score), reasons, rejections };
}

/** Find, score and rank available vehicles for a booking document. */
async function findMatches(booking, { limit = 20, includeIneligible = false } = {}) {
  const need = requiredCapacity(booking);
  const query = includeIneligible ? {} : { availability: 'available', capacityKg: { $gte: need } };
  if (!includeIneligible && booking.vehicleRequirement?.vehicleType) {
    query.vehicleType = booking.vehicleRequirement.vehicleType;
  }

  const vehicles = await Vehicle.find(query)
    .populate('owner', 'name phone isActive preferredRoutes')
    .limit(500)
    .lean();

  return vehicles
    .map((v) => ({ vehicle: v, ...scoreVehicle(v, booking) }))
    .filter((m) => includeIneligible || m.eligible)
    .sort((a, b) => b.score - a.score || a.vehicle.capacityKg - b.vehicle.capacityKg)
    .slice(0, limit);
}

module.exports = { scoreVehicle, findMatches, requiredCapacity, routeScore, WEIGHTS };
