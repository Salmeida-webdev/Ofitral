import {defineConfig} from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
 plugins:[react()],
 build:{outDir:"web-dist",emptyOutDir:true,rolldownOptions:{output:{hashCharacters:"hex"}}},
 server:{proxy:{"/api":{target:"http://127.0.0.1:8787",changeOrigin:true,headers:{"x-ofitral-proxy-key":"local-development-only"}}}}
});
