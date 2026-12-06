import { readFileSync, writeFileSync, mkdirSync, cpSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-board.ts';

interface Protocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
}
interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: Protocol[];
  watchlist: string[];
}

const excludedCategories = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
const excludedWord = /\b(?:wrapped|staked|staking)\b/i;
const versionSuffix = /\s+v?\d+(?:\.\d+)*$/i;
const exchangePrefix = /^(?:Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)/i;
const categoryOf = (p: Protocol) => p.category ?? 'Uncategorized';

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function eligible(p: Protocol, floor: number): boolean {
  return p.mcap_usd === null && p.tvl_usd >= floor &&
    !excludedCategories.has(categoryOf(p)) && !excludedWord.test(p.name) &&
    !versionSuffix.test(p.name) && !exchangePrefix.test(p.name);
}

function farmPlan(p: Protocol): string[] {
  const chain = p.chains[0] ?? 'its supported chain';
  const context = `${p.name} on ${chain} (snapshot TVL $${p.tvl_usd.toLocaleString('en-US')})`;
  const closing = `Over the next 4 weeks, revisit ${p.name} weekly, keep transaction records, and check its official points and announcement channels; the snapshot records no token and promises no reward.`;
  switch (categoryOf(p)) {
    case 'Dexs':
      return [
        `On day 1, open ${context}, inspect a liquid pair and pool fees, then make a small swap; budget $20-$50 in assets plus the chain's quoted gas.`,
        `For weeks 1-4, provide $50-$100 of liquidity in a pair you understand, keep a gas reserve and make one needed swap weekly; review fees and impermanent loss before withdrawing.`,
        closing,
      ];
    case 'Lending':
    case 'Uncollateralized Lending':
      return [
        `On day 1, inspect ${context} and its supported collateral, deposit $50-$100 of an asset you already hold, and budget the quoted approval and deposit gas.`,
        `During week 1, if the market allows it, borrow a small amount below 20% loan-to-value and repay it once; review interest and liquidation terms and monitor the position weekly for 4 weeks.`,
        closing,
      ];
    case 'Perpetuals':
    case 'Derivatives':
      return [
        `On day 1, review ${context}, margin rules, trading fees and funding; allocate a $20-$50 test budget plus gas before placing any trade.`,
        `For weeks 1-4, place a small fully collateralized position only when you have a trading reason, close it deliberately and log fees and funding; do not manufacture volume.`,
        closing,
      ];
    case 'Bridge':
    case 'Cross Chain Bridge':
      return [
        `On day 1, inspect the route and finality for ${context}; quote both chain fees and bridge fees for a $20-$50 transfer before signing.`,
        `Over 4 weeks, bridge only for a real destination-chain use, confirm arrival, use the received funds there and record the transfer; leave gas on both chains.`,
        closing,
      ];
    default:
      return [
        `On day 1, inspect the official app for ${context}, read its ${categoryOf(p)} product terms and choose one real action; reserve $20-$50 in assets plus quoted gas.`,
        `Over weeks 1-4, complete a useful interaction on ${chain} and revisit weekly; record transaction hashes and actual fees, and keep your active address history without artificial volume.`,
        closing,
      ];
  }
}

function buildBoard(snapshot: Snapshot) {
  const tokenPeers = snapshot.protocols.filter(p => p.mcap_usd !== null && p.tvl_usd > 0);
  const globalRatios = tokenPeers.map(p => p.mcap_usd! / p.tvl_usd);
  const globalMultiple = median(globalRatios);
  const valuationPeers = tokenPeers.map(p => ({
    slug: p.slug, name: p.name, category: categoryOf(p),
    mcap_usd: p.mcap_usd!, tvl_usd: p.tvl_usd, ratio: p.mcap_usd! / p.tvl_usd,
  }));
  const categories = [...new Set(snapshot.protocols.map(categoryOf))].sort();
  const categoryModels = categories.map(category => {
    const ratios = tokenPeers.filter(p => categoryOf(p) === category).map(p => p.mcap_usd! / p.tvl_usd);
    const fallback = ratios.length < 3;
    return {
      category,
      comparable_count: ratios.length,
      valuation_sample_count: fallback ? globalRatios.length : ratios.length,
      multiple: fallback ? globalMultiple : median(ratios),
      multiple_source: fallback ? 'Global median' : 'Category median',
      peer_ratio_min: Math.min(...(fallback ? globalRatios : ratios)),
      peer_ratio_max: Math.max(...(fallback ? globalRatios : ratios)),
    };
  });
  const models = new Map(categoryModels.map(m => [m.category, m]));
  let floor = 5_000_000;
  let selected = snapshot.protocols.filter(p => eligible(p, floor));
  if (selected.length < 100) {
    floor = 1_000_000;
    selected = snapshot.protocols.filter(p => eligible(p, floor));
  }
  const watchlist = new Set(snapshot.watchlist);
  const rows = selected.map(p => {
    const category = categoryOf(p);
    const model = models.get(category)!;
    const steps = farmPlan(p);
    return {
      slug: p.slug, name: p.name, category, chains: p.chains,
      tvl_usd: p.tvl_usd, change_7d: p.change_7d, listed_at: p.listed_at,
      tracking_days: p.listed_at === null ? null : Math.floor((Date.parse(snapshot.as_of) - Date.parse(p.listed_at)) / 86_400_000),
      implied_value_usd: Math.round(p.tvl_usd * model.multiple),
      multiple: model.multiple, multiple_source: model.multiple_source,
      comparable_count: model.comparable_count, valuation_sample_count: model.valuation_sample_count,
      in_watchlist: watchlist.has(p.slug), token_status: 'No token recorded',
      farm_plan: steps, farm_steps: steps,
    };
  }).sort((a, b) => b.implied_value_usd - a.implied_value_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .map((row, i) => ({ rank: i + 1, ...row }));
  return {
    as_of: snapshot.as_of, source: snapshot.source, universe_count: snapshot.protocols.length,
    watchlist_count: snapshot.watchlist.length, tvl_floor_usd: floor,
    global_multiple: globalMultiple, global_comparable_count: globalRatios.length,
    method: 'Implied value = TVL x median recorded-token market cap / TVL; category peers when n >= 3, otherwise all recorded-token peers. Rounded to whole USD.',
    category_models: categoryModels, valuation_peers: valuationPeers, rows,
  };
}

const root = dirname(fileURLToPath(import.meta.url));
const inputFlag = process.argv.indexOf('--input');
const input = inputFlag >= 0 ? process.argv[inputFlag + 1] : process.env.MAKEFUN_INPUT_PATH ?? '/input/snapshot.json';
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const snapshot: Snapshot = JSON.parse(readFileSync(input, 'utf8'));
const board = buildBoard(snapshot);
mkdirSync(output, { recursive: true });
writeFileSync(join(output, 'board.json'), JSON.stringify(board, null, 2) + '\n');
cpSync(join(root, 'dashboard'), join(output, 'dashboard'), { recursive: true });
cpSync(join(root, 'screenshots'), join(output, 'screenshots'), { recursive: true });
writeFileSync(join(output, 'data.js'), 'window.RADAR_DATA=' + JSON.stringify(board) + ';\n');
console.log(`Board written: ${board.rows.length} protocols; watchlist ${board.rows.filter(r => r.in_watchlist).length}/${snapshot.watchlist.length}.`);
writeFileSync(join(output, 'dossier.json'), buildDossier(output, { text_max_bytes: 65536 }));
console.log('Dossier written.');
