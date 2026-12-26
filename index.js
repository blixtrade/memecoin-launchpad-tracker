import { call, addr, API, KEY_URL, MemecoinApiError } from './lib/client.js';
import { usd, pct, num, short, ago, yes, table } from './lib/format.js';
export { API, KEY_URL, MemecoinApiError };
export const PADS = ['pumpfun', 'letsbonk', 'bags', 'believe', 'moonshot', 'boop', 'jupstudio', 'meteora-dbc', 'launchlab', 'heaven', 'virtuals', 'stonkfun', 'float', 'mayhem'];
export const USAGE = 'Usage: memecoin-launchpad-tracker [launchpad] [--limit 20] [--json]\nLaunchpads: ' + PADS.join(', ');

/** The newest coins on every launchpad, or one. */
export const recent = ({ launchpad, limit = 20, ...o } = {}) => call('/v1/memecoin/recent', { ...o, query: { launchpad, limit } });

export const view = (d) => table(d.coins || [], [
  ['PAD', (c) => c.launchpad], ['TICKER', (c) => c.symbol], ['MCAP', (c) => usd(c.market_cap_usd)], ['HOLDERS', (c) => c.holders],
  ['GRAD', (c) => yes(c.graduated)], ['AGE', (c) => ago(c.created_at)], ['MINT', (c) => c.mint],
]);

export async function run(args) {
  const launchpad = args._[0];
  if (launchpad !== undefined && !PADS.includes(launchpad)) throw new Error(`Unknown launchpad "${launchpad}". Valid launchpads: ${PADS.join(', ')}`);
  const limit = args.limit === undefined ? 20 : Number(args.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new Error('--limit must be an integer between 1 and 50');
  const data = await recent({ launchpad, limit });
  return { data, text: view(data) };
}
