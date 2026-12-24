// Empty fields count as zero so a cashier can enter minutes alone.
export function chargeMinutes(hours, minutes) {
  if (!/^\d{0,2}$/.test(hours) || !/^\d{0,2}$/.test(minutes)) return null;
  const total = Number(hours) * 60 + Number(minutes);
  return Number(minutes) < 60 && total > 0 && total <= 1440 ? total : null;
}
