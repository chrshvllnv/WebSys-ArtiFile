const fs = require('fs');
const path = require('path');

// The source assets live in /assets. Vercel serves /client as the static output
// directory, so copy them into /client/assets during the build as well.
const root = path.resolve(__dirname, '..');
const source = path.join(root, 'assets');
const target = path.join(root, 'client', 'assets');

if (!fs.existsSync(source)) {
  throw new Error(`Assets folder not found: ${source}`);
}

fs.cpSync(source, target, { recursive: true, force: true });
console.log(`Copied assets to ${target}`);
