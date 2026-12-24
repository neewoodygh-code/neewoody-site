/* © 2015–2026 Neewoody Custom Woodwork, Accra. All rights reserved. Not licensed for copying, rebranding or resale;
 * see https://neewoodygh.com/terms */
/* The Job Pricing sums, moved word for word out of carpenter-pricing.html (2026-12-24) so the Projects tab shows the
 * same price for a quote as Job Pricing does. calcQuote(quote, config) with config = /api/pricing/config. */
window.QuoteCalc = (function () {
'use strict';
const DEFAULT_OVERHEAD = {
  billableDays: 20,
  ownerRate: 200,
  labourRates: { supervisor:200, lead:150, hand:100, trainee:50 },
  tierMults: { basic:1.35, standard:1.55, premium:1.80, luxury:2.00 },
  addOnPcts: { rush:20, customDesign:12, cnc:18, remoteInstall:8 },
  running: [
    { id:'r01', name:'Workshop rent / space', amount:500,  hint:'Monthly rent or equivalent if owned' },
    { id:'r02', name:'Electricity',           amount:200,  hint:'Workshop power — lights, machines, charging' },
    { id:'r03', name:'Transport / fuel',      amount:300,  hint:'Material runs, site visits' },
    { id:'r04', name:'Phone & internet',      amount:100,  hint:'Business calls, WhatsApp, data' },
    { id:'r05', name:'Miscellaneous',         amount:150,  hint:'Small consumables, unexpected costs' },
  ],
  capital: [
    { id:'c01', name:'Table saw',         cost:12000, lifeYears:7   },
    { id:'c02', name:'Router(s)',         cost:3000,  lifeYears:3   },
    { id:'c03', name:'Drills & drivers',  cost:5000,  lifeYears:4   },
    { id:'c04', name:'Circular saw',      cost:2000,  lifeYears:4   },
    { id:'c05', name:'Sander(s)',         cost:1500,  lifeYears:3   },
    { id:'c06', name:'Other tools',       cost:5000,  lifeYears:3   },
  ],
};

function calcOverheadDay(cfg) {
  const c = cfg || DEFAULT_OVERHEAD;
  const running  = (c.running||[]).reduce((s,r) => s + (+r.amount||0), 0);
  const capital  = (c.capital||[]).reduce((s,x) => s + (+x.cost||0) / (Math.max(1,+x.lifeYears||1) * 12), 0);
  const days     = Math.max(1, +c.billableDays||20);
  return Math.round((running + capital) / days);
}

const TIERS = [
  { id:'basic',    label:'Basic Build',    sub:'Just the essentials',      mult:1.35 },
  { id:'standard', label:'Standard Build', sub:'Functional & presentable', mult:1.55 },
  { id:'premium',  label:'Premium',        sub:'We take our time',         mult:1.80 },
  { id:'luxury',   label:'Luxury',         sub:'At your beck and call',    mult:2.00 },
];

const ADDONS = [
  { id:'rush',         label:'Rush',          pct:20 },
  { id:'customDesign', label:'Custom design', pct:12 },
  { id:'cnc',          label:'CNC / carved',  pct:18 },
  { id:'remoteInstall',label:'Remote install', pct:8 },
];

// Effective per-member multipliers: the member's saved config wins, else the
// defaults above. Lets each carpenter price to their own market instead of
// inheriting one fixed set of margins.
const tierMultFor = (cfg, id) => { const d = TIERS.find(t => t.id === id); const dv = d ? d.mult : 1; return (cfg && cfg.tierMults && cfg.tierMults[id] != null) ? +cfg.tierMults[id] : dv; };
const addOnPctFor = (cfg, id) => { const d = ADDONS.find(a => a.id === id); const dv = d ? d.pct : 0; return (cfg && cfg.addOnPcts && cfg.addOnPcts[id] != null) ? +cfg.addOnPcts[id] : dv; };

const LABOUR_RATES = { supervisor:200, lead:150, hand:100, trainee:50 };
const EXP_CATS   = ['materials','labour','logistics','overhead','other'];
const matTotal = m => {
  if (m.subItems?.length) return m.subItems.reduce((s,si)=>s+(si.qty||0)*(si.unitPrice||0), 0);
  return (m.qty||0)*(m.unitPrice||0);
};

// ── Pricing engine ────────────────────────────────────────────────────
function calcQuote(q, overheadCfg) {
  const tier        = TIERS.find(t=>t.id===q.tierId) || TIERS[1];
  const totalDays   = (q.workshopDays||0) + (q.siteDays||0);
  const contingency = q.contingencyPct || 0;
  const effectiveDays = contingency > 0 ? Math.ceil(totalDays * (1 + contingency/100)) : totalDays;
  const dayRate     = calcOverheadDay(overheadCfg);
  const overhead    = dayRate * effectiveDays;
  const rates       = overheadCfg?.labourRates || LABOUR_RATES;
  let labour = 0;
  (q.crew||[]).forEach(r => { labour += (rates[r.roleId]||0) * (r.count||0) * (r.days||effectiveDays); });
  const ownerRate = overheadCfg?.ownerRate ?? DEFAULT_OVERHEAD.ownerRate;
  if (q.includeOwner) labour += ownerRate * (q.ownerDays||effectiveDays);
  const allMats  = [...(q.materials||[]), ...(q.optionals||[])];
  const matAmt   = allMats.filter(m=>m.on).reduce((s,m)=>s+matTotal(m), 0);
  const log      = q.logistics||{};
  const logistics= (+log.primary||0) + (+log.secondary||0)*(log.secondaryReturn?2:1) + (+log.siteVisits||0)*(+log.siteVisitCost||0) + (+log.stayNights||0)*(+log.stayRooms||1)*(+log.stayRate||0);
  const rawCost  = overhead + labour + matAmt + logistics;
  let addOnMult  = 1;
  Object.entries(q.addOns||{}).forEach(([id,on])=>{ if(on) addOnMult *= 1 + (addOnPctFor(overheadCfg,id)/100); });
  const tMult        = tierMultFor(overheadCfg, tier.id);
  const quotedPrice  = rawCost * tMult * addOnMult;
  const grossMargin  = quotedPrice - rawCost;
  const marginPct    = quotedPrice>0?(grossMargin/quotedPrice)*100:0;
  return { overhead, labour, matAmt, logistics, rawCost, tier, tierMult:tMult, addOnMult, quotedPrice, grossMargin, marginPct, dayRate, effectiveDays };
}

function calcActual(exp=[]) {
  return EXP_CATS.reduce((acc,cat)=>{ acc[cat]=exp.filter(e=>e.category===cat).reduce((s,e)=>s+(+e.amount||0),0); return acc; },{});
}


return { DEFAULT_OVERHEAD, TIERS, ADDONS, LABOUR_RATES, EXP_CATS, calcOverheadDay, tierMultFor, addOnPctFor, matTotal, calcQuote, calcActual };
})();
