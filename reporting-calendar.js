const juba = new Intl.DateTimeFormat("en-GB", {timeZone:"Africa/Juba", year:"numeric", month:"2-digit", day:"2-digit"});
const dateLabel = new Intl.DateTimeFormat("en-GB", {timeZone:"UTC", dateStyle:"long"});

export function jubaDay(now = new Date()) {
  const parts = Object.fromEntries(juba.formatToParts(now).map(({type,value})=>[type,value]));
  return Number(parts.year + parts.month + parts.day);
}

export function reportingDeadline(period) {
  const date = new Date(Date.UTC(Math.floor(period/100), period%100, 20));
  const day = date.getUTCFullYear()*10000 + (date.getUTCMonth()+1)*100 + date.getUTCDate();
  return {day,label:dateLabel.format(date)};
}

export function reportingOpen(period, today = jubaDay()) {
  return period >= 202601 && today < reportingDeadline(period).day;
}

export function defaultReportingPeriod(periods, today = jubaDay()) {
  return periods.findLast(period=>!reportingOpen(period,today));
}
