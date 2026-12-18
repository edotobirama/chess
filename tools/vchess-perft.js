// node tools/vchess-perft.js <vchess.js> <dir-with-perft-files> [maxNodes]
const V = require(process.argv[2]); const fs = require('fs'), path = require('path');
const dir = process.argv[3], MAX = +(process.argv[4] || 300000);
const map = { 'tricky.perft': 'standard', 'atomic.perft': 'atomic', 'crazyhouse.perft': 'crazyhouse', 'horde.perft': 'horde', 'racingkings.perft': 'racingkings', '3check.perft': 'threecheck', 'giveaway.perft': 'antichess', 'chess960.perft': 'chess960', 'random.perft': 'standard' };
let pass = 0, fail = 0;
for (const [file, variant] of Object.entries(map)) {
  const p = path.join(dir, file); if (!fs.existsSync(p)) continue;
  const blocks = fs.readFileSync(p, 'utf8').split(/\n\s*\n/);
  let done = 0;
  for (const b of blocks) {
    const id = (b.match(/^id (.*)$/m) || [])[1], epd = (b.match(/^epd (.*)$/m) || [])[1]; if (!epd) continue;
    if ((file === 'chess960.perft' || file === 'random.perft') && done >= 40) break;
    done++;
    const g = new V(variant, epd + (/\d+ \d+$/.test(epd) ? '' : ' 0 1'), { chess960: file === 'chess960.perft' || /atomic960/.test(id || '') });
    for (const m of b.matchAll(/^perft (\d+) (\d+)$/mg)) {
      const d = +m[1], want = +m[2]; if (want > MAX) continue;
      const got = g.perft(d);
      if (got === want) pass++; else { fail++; console.log(`FAIL ${variant} ${id} d${d}: got ${got} want ${want}  ${epd}`); }
    }
  }
}
console.log(`pass ${pass} fail ${fail}`);
