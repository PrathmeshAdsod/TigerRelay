import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Gemini Developer API supported territories, checked 2026-11-27.
// https://ai.google.dev/gemini-api/docs/available-regions
// https://ai.google.dev/gemini-api/terms
// Omit EEA, UK and Switzerland, including EU outermost territories.
// Unknown locations receive the default response.
const eligible = `
AD AE AG AI AL AM AO AQ AR AS AU AW AZ BA BB BD BH BI BL BM BN BO
BQ BR BS BT BW BZ CA CC CD CF CG CI CK CL CM CO CR CV CW CX DJ DM
DO DY DZ EC EG EH ER ET FJ FK FM FO FX GA GD GE GH GI GL GM GN GQ
GS GT GU GW GY HM HN HT HV ID IL IN IO IQ JM JO JP KE KG KH KI KM
KN KR KW KY KZ LA LB LC LK LR LS LY MA MC MD ME MG MH MK ML MN MP
MR MS MU MV MW MX MY MZ NA NC NE NF NG NI NP NR NU NZ OM PA PE PG
PH PK PM PN PR PS PW PY QA RW SA SB SC SD SG SH SL SM SN SO SR SS
ST SV SY SZ TC TD TG TH TJ TK TM TN TO TP TR TT TV TW TZ UA UG UK
UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YU ZA ZM ZW
`
  .trim()
  .split(/\s+/)

const name = 'cloud-region.json'
writeFileSync(join('dist', name), JSON.stringify({ eligible: false }))
for (const code of eligible) {
  const folder = join('dist', 'regional', 'ALL_' + code.toLowerCase())
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, name), JSON.stringify({ eligible: true }))
}
console.log(
  'Prepared Firebase Hosting cloud availability for ' +
    eligible.length +
    ' territories.',
)
