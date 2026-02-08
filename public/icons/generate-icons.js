// This creates simple placeholder icons using Node.js canvas
// For production, replace with actual icons
const fs = require('fs');

// Simple SVG icon as base64 PNG placeholder
const svg192 = `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 192 192">
  <rect width="192" height="192" fill="#3b82f6" rx="32"/>
  <text x="96" y="115" font-family="Arial" font-size="72" font-weight="bold" fill="white" text-anchor="middle">AT</text>
</svg>`;

const svg512 = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#3b82f6" rx="64"/>
  <text x="256" y="300" font-family="Arial" font-size="180" font-weight="bold" fill="white" text-anchor="middle">AT</text>
</svg>`;

fs.writeFileSync('icon-192x192.svg', svg192);
fs.writeFileSync('icon-512x512.svg', svg512);
console.log('SVG icons created. Convert to PNG for production use.');
