// System parameters and ABES Cloud rate card. Change values here only.
export default {
  utilisation: 0.7, minInstances: 1, daysPerMonth: 30, reservedHours: 720, reservedDiscount: 0.4,
  vms: { Small: { price: 4, cap: 100 }, Medium: { price: 8, cap: 200 }, Large: { price: 16, cap: 400 } },
  paas: { price: 6, cap: 150 }, saasPerUser: 150,
  onPrem: { upfront: 240000, months: 36, upkeep: 3000, cap: 400 },
  storagePerGB: 2, transferPerGB: 5
};
