const kidHex = "14eeabf30c14b7fbf3008c03099ce011";
const kidB64 = btoa(kidHex.match(/\w{2}/g).map(a => String.fromCharCode(parseInt(a, 16))).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
console.log(kidB64);
