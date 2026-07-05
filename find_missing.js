const fs = require('fs');
const files = fs.readdirSync('.').filter(f => f.endsWith('.html'));
const missing = [];
for (let file of files) {
  const content = fs.readFileSync(file, 'utf8');
  if (content.includes('<nav>') && !content.includes('hamburger-btn')) {
    missing.push(file);
  }
}
console.log(missing.join(', '));
