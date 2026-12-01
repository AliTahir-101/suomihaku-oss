import {readdirSync} from "node:fs";
import {spawnSync} from "node:child_process";
// Public snapshot: skip unit tests that import excluded private modules.
const skip=new Set(["brain-decision.test.ts","brain-evidence-bundle.test.ts","brain-generation-review.test.ts","data-transfer.test.ts"]);
const files=readdirSync("tests/unit").filter(f=>f.endsWith(".test.ts")&&!skip.has(f)).sort();
// React DOM rendering needs the client runtime; server services need the
// react-server export condition. Preserve both boundaries without mocking them.
const dom=new Set(["brain-answer-presentation.test.ts","brain-answer.test.ts","brain-evidence-answer.test.ts","privacy-auth.test.ts","seo-links.test.ts"]);
let failed=false;
for(const server of [true,false]) {
 const selected=files.filter(f=>server?!dom.has(f):dom.has(f)).map(f=>"tests/unit/"+f);
 const result=spawnSync(process.execPath,[...(server?["--conditions=react-server"]:[]),"--import","tsx","--import","./tests/unit/setup-brain-env.ts","--test",...selected],{stdio:"inherit"});
 if(result.status!==0)failed=true;
}
process.exitCode=failed?1:0;
