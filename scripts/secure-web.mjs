import {readFileSync,writeFileSync,unlinkSync} from "node:fs";
import {createHash} from "node:crypto";
import {join} from "node:path";

const path="web-dist/index.html";
let html=readFileSync(path,"utf8");
const match=html.match(/<script type="module"[^>]* src="([^"]+)"[^>]*><\/script>/);
if(!match||!/^\/assets\/[a-z0-9.-]+\.js$/.test(match[1]))throw Error("Entrada JavaScript inválida.");
const asset=join("web-dist",match[1]);
const script=readFileSync(asset,"utf8").replace(/<\/script/gi,"<\\/script");
html=html.replace(match[0],()=>'<script type="module">'+script+'</script>');
const hash=createHash("sha256").update(script).digest("base64");
writeFileSync(path,html);
unlinkSync(asset);
writeFileSync("web-dist/_headers",`/*
  Content-Security-Policy: default-src 'self'; script-src 'sha256-${hash}' 'strict-dynamic'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/media/*
  Cache-Control: public, max-age=86400
/portraits/*
  Cache-Control: public, max-age=86400
`);
