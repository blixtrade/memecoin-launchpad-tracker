import { call, addr, API, KEY_URL, MemecoinApiError } from './lib/client.js';
import { usd, pct, num, short, ago, yes, table } from './lib/format.js';
export { API, KEY_URL, MemecoinApiError };
export const PADS = ['pumpfun', 'letsbonk', 'bags', 'believe', 'moonshot', 'boop', 'jupstudio', 'meteora-dbc', 'launchlab', 'heaven', 'virtuals', 'stonkfun', 'float', 'mayhem'];
export const USAGE = 'Usage: memecoin-launchpad-tracker [launchpad] [--limit 20] [--json] [--csv] [--only-graduated] [--min-mcap 10000] [--list-pads]\nLaunchpads: ' + PADS.join(', ');

/** The newest coins on every launchpad, or one. */
export const recent = ({ launchpad, limit = 20, ...o } = {}) => call('/v1/memecoin/recent', { ...o, query: { launchpad, limit } });

export const view = (d) => table(d.coins || [], [
  ['PAD', (c) => c.launchpad], ['TICKER', (c) => c.symbol], ['MCAP', (c) => usd(c.market_cap_usd)], ['HOLDERS', (c) => c.holders],
  ['GRAD', (c) => yes(c.graduated)], ['AGE', (c) => ago(c.created_at)], ['MINT', (c) => c.mint],
]);

const cell = (v) => { const s = v === null || v === undefined ? '' : String(v); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export const csv = (d) => [['launchpad','symbol','market_cap_usd','holders','graduated','created_at','mint'].join(','), ...(d.coins || []).map((c) => [c.launchpad, c.symbol, c.market_cap_usd, c.holders, c.graduated, c.created_at, c.mint].map(cell).join(','))].join('\n');

export async function run(args) {
  if (args['list-pads']) return { data: { launchpads: PADS }, text: PADS.join('\n') };
  const graduatedOnly = Boolean(args['only-graduated'] || args['graduated-only']);
  const minMcap = args['min-mcap'] === undefined ? undefined : Number(args['min-mcap']);
  if (minMcap !== undefined && (!Number.isFinite(minMcap) || minMcap < 0)) throw new Error('--min-mcap must be a non-negative number');
  const data = await recent({ launchpad: args._[0], limit: Number(args.limit) || 20 });
  if (graduatedOnly || minMcap !== undefined) data.coins = (data.coins || []).filter((c) => (!graduatedOnly || c.graduated === true) && (minMcap === undefined || (c.market_cap_usd ?? 0) >= minMcap));
  return { data, text: args.csv ? csv(data) : view(data) };
}
