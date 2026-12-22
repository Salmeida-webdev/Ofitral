import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
const path="web-dist/index.html";
let html=readFileSync(path,"utf8");
const match=html.match(/<script type="module"[^>]* src="([^"]+)"[^>]*><\/script>/);
if(!match)throw Error("Entrada JavaScript não encontrada.");
const boot='import('+JSON.stringify(match[1])+');';
html=html.replace(match[0],'<script type="module">'+boot+'</script>');
const hash=createHash("sha256").update(boot).digest("base64");
writeFileSync(path,html);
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
