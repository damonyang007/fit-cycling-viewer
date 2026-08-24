import { readFileSync, writeFileSync } from 'node:fs';
import FitParser from 'fit-file-parser';

const buf = readFileSync('D:/code/demo/MAGENE_C706_2026-08-21_082148_832789(1).fit');
const data = await new Promise((resolve, reject) => {
  new FitParser({ mode: 'both' }).parse(buf, (err, d) => (err ? reject(err) : resolve(d)));
});
const recs = (data.records ?? []).filter(r => r.position_lat !== undefined);
writeFileSync('C:/Users/EDY/AppData/Local/Temp/opencode/fit-probe/fit-points.json', JSON.stringify(recs.map(r => ({ lat: r.position_lat, lon: r.position_long }))));
console.log('points', recs.length);
