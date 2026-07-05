const fs = require('fs');
const files = fs.readdirSync('.');
const search = 'resumeBackgroundImageUrl';
const search2 = 'unsplash';
const search3 = 'generateResume';

files.forEach(f => {
  if (!f.endsWith('.js') && !f.endsWith('.html') && !f.endsWith('.css')) return;
  const c = fs.readFileSync(f, 'utf8');
  if (c.includes(search) || c.includes(search2) || c.includes(search3)) {
     console.log(`Found in ${f}`);
  }
});
