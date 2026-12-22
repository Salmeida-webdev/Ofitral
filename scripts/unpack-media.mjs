import {readFileSync,writeFileSync,mkdirSync,readdirSync,existsSync} from "node:fs";
import {join,dirname} from "node:path";
import {gunzipSync} from "node:zlib";
const parts=readdirSync("assets").filter(x=>/^media\.tar\.gz\.part-\d+$/.test(x)).sort();
if(!parts.length)throw Error("Arquivo de mídia ausente.");
const tar=gunzipSync(Buffer.concat(parts.map(x=>readFileSync(join("assets",x)))));
for(let pos=0;pos+512<=tar.length;){
 const h=tar.subarray(pos,pos+512),name=h.subarray(0,100).toString().replace(/\0.*$/s,""),prefix=h.subarray(345,500).toString().replace(/\0.*$/s,"");
 if(!name)break;
 const path=(prefix?prefix+"/":"")+name;
 const size=parseInt(h.subarray(124,136).toString().replace(/\0.*$/s,"").trim(),8)||0;
 const type=String.fromCharCode(h[156]);
 if(!/^(media|portraits|editorial|fonts)\/[a-zA-Z0-9_./-]*$/.test(path)||path.split("/").includes(".."))throw Error("Caminho de mídia inválido.");
 if(type==="0"||type==="\0"){
  const target=join("public",path);mkdirSync(dirname(target),{recursive:true});
  const data=tar.subarray(pos+512,pos+512+size);
  if(!existsSync(target)||!readFileSync(target).equals(data))writeFileSync(target,data);
 }
 pos+=512+Math.ceil(size/512)*512;
}
