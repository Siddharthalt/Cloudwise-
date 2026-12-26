import C from './config.js';
const sum = a => a.reduce((x, y) => x + y, 0);
const need = (t, cap) => t.map(r => Math.max(C.minInstances, Math.ceil(r / (cap * C.utilisation))));

// Scale-up takes 1 hour, so hour h only has what was asked for at h-1. Scale-down is immediate.
// step = most instances that can be added per hour (PaaS = 1). Two passes make the day wrap around.
function scale(n, step = Infinity) {
  const run = [...n];
  let prev = Math.min(n[23], n[0]);
  for (let i = 0; i < 48; i++) { const h = i % 24; prev = run[h] = Math.min(n[h], n[(h + 23) % 24], prev + step); }
  return run;
}

function sim(traffic, cap, price, step) {
  const needed = need(traffic, cap), running = scale(needed, step), peak = Math.max(...needed);
  return {
    needed, running, peak,
    compute: sum(running) * price * C.daysPerMonth,
    wastePct: +(100 * (peak * 24 - sum(needed)) / (peak * 24)).toFixed(1),
    saved: (peak * 24 - sum(running)) * price * C.daysPerMonth,
    breaches: needed.flatMap((x, h) => running[h] < x ? [h] : [])
  };
}

export function validate(w = {}) {
  const num = k => Number.isFinite(w[k]) && w[k] >= 0;
  for (const k of ['users', 'storageGB', 'dataOutGB']) if (!num(k)) return `${k} must be a number, 0 or more`;
  if (!Array.isArray(w.traffic) || w.traffic.length !== 24 || !w.traffic.every(x => Number.isFinite(x) && x >= 0))
    return 'traffic must be 24 numbers (requests per second), 0 or more';
  for (const k of ['osControl', 'onCampus']) if (typeof w[k] !== 'boolean') return `${k} must be true or false`;
}

export function estimate(w) {
  const extra = { storage: w.storageGB * C.storagePerGB, transfer: w.dataOutGB * C.transferPerGB };
  const row = (compute, x = extra) => ({ compute: Math.round(compute), ...x, total: Math.round(compute + x.storage + x.transfer) });
  // Cheapest VM size for on-demand
  const [size, iaas] = Object.entries(C.vms).map(([s, v]) => [s, sim(w.traffic, v.cap, v.price)]).sort((a, b) => a[1].compute - b[1].compute)[0];
  // Reserved: cheapest size when the peak is reserved for all 720 hours
  const reserved = Object.entries(C.vms).map(([s, v]) => {
    const count = Math.max(...need(w.traffic, v.cap));
    return { size: s, count, cost: count * v.price * (1 - C.reservedDiscount) * C.reservedHours };
  }).sort((a, b) => a.cost - b.cost)[0];
  // Mixed: try every size and every reserved count, keep the cheapest
  let mix;
  for (const [s, v] of Object.entries(C.vms)) {
    const run = scale(need(w.traffic, v.cap));
    for (let r = 0; r <= Math.max(...run); r++) {
      const cost = r * v.price * (1 - C.reservedDiscount) * C.reservedHours + sum(run.map(x => Math.max(0, x - r))) * v.price * C.daysPerMonth;
      if (!mix || cost < mix.cost) mix = { size: s, reserved: r, cost };
    }
  }
  const paas = sim(w.traffic, C.paas.cap, C.paas.price, 1);
  const o = C.onPrem, servers = Math.max(...need(w.traffic, o.cap)), none = { storage: 0, transfer: 0 };
  const costs = {
    'On-demand IaaS': row(iaas.compute), 'Reserved IaaS': row(reserved.cost), 'Mixed IaaS': row(mix.cost),
    PaaS: row(paas.compute), SaaS: row(w.users * C.saasPerUser, none),
    'On-premise': row(servers * (o.upfront / o.months + o.upkeep), none)
  };

  let service, deployment; const reasons = [];
  if (w.osControl || w.onCampus) { service = 'IaaS'; reasons.push(w.osControl ? 'You need OS-level control, which only IaaS gives.' : 'Data stays on campus, so you manage the servers yourself (IaaS style).'); }
  else { service = costs.SaaS.total < costs.PaaS.total ? 'SaaS' : 'PaaS'; reasons.push(`No OS control needed; ${service} is the cheaper managed option.`); }
  const bursty = Math.max(...need(w.traffic, C.vms.Large.cap)) > C.minInstances;
  if (w.onCampus) { deployment = bursty ? 'Hybrid' : 'Private'; reasons.push(bursty ? 'Data stays on campus; peaks need more than one Large server, so burst non-sensitive work to public cloud.' : 'Data stays on campus and one Large server covers the peak.'); }
  else if (w.shared) { deployment = 'Community'; reasons.push('Infrastructure is shared with other colleges that have the same needs.'); }
  else { deployment = 'Public'; reasons.push('No campus or sharing constraint, so public cloud gives pay-as-you-go elasticity.'); }

  // Break-even: cumulative on-prem (upfront on day one) against on-demand IaaS
  const cloud = costs['On-demand IaaS'].total, running = servers * o.upkeep, up = servers * o.upfront;
  const breakEvenMonth = cloud > running ? Math.floor(up / (cloud - running)) + 1 : null;

  return { service, deployment, reasons, costs, vmSize: size, reservedPlan: reserved, mixedPlan: mix,
    onPremServers: servers, elasticity: { iaas, paas }, breakEven: { month: breakEvenMonth, upfront: up, onPremMonthly: running, cloudMonthly: cloud } };
}
