const fs = require('node:fs');
const path = require('node:path');
const root = __dirname, dist = path.join(root, 'dist');
const files = require('./public-assets');
if (path.dirname(path.resolve(dist)) !== path.resolve(root))
    throw new Error('Refusing to build outside the project directory.');
fs.rmSync(dist, {
    recursive: true,
    force: true
});
fs.mkdirSync(dist, {
    recursive: true
});
for (const file of files)
    fs.copyFileSync(path.join(root, file), path.join(dist, file));
console.log(`Prepared ${files.length} Cloudflare Worker assets in dist/`);
