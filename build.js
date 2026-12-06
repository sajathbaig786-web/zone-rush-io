// Joins the source files into public/index.html (served by server.js) and dist/practice.html (works without a server).
const fs=require('fs'),path=require('path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const app=['core.js','art.js','render.js','main.js','input.js','net.js'].map(f=>read('client/'+f)).join('\n');
const content=`<title>ZONE RUSH.IO</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap">
<style>
${read('client/style.css')}
</style>

${read('client/page.html')}
<script>
${read('shared/engine.js')}
</script>
<script>
(()=>{
'use strict';
${app}
})();
</script>
`;
const doc=`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover">
<link rel="icon" href="data:,">
<style>body{margin:0}[hidden]{display:none!important}</style>
</head>
<body>
${content}</body>
</html>
`;
for(const d of['public','dist'])fs.mkdirSync(path.join(__dirname,d),{recursive:true});
fs.writeFileSync(path.join(__dirname,'public/index.html'),doc);
fs.writeFileSync(path.join(__dirname,'dist/practice.html'),doc);
fs.writeFileSync(path.join(__dirname,'dist/artifact.html'),content);
console.log('Built public/index.html');
