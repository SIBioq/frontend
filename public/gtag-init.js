// Arranque de Google Analytics. Vive en un archivo y no en línea en
// index.html para que la Content-Security-Policy (vercel.json) lo permita con
// 'self', sin hashes que se rompen en silencio al tocar este código.
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', 'G-PHVRKEJ2DN');
