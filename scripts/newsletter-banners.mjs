// Génère les bannières de marque des newsletters (public/newsletter/*.jpg, 1200×480).
// Usage : node scripts/newsletter-banners.mjs — à relancer seulement si la charte change.
import sharp from "sharp";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const W = 1200, H = 480;
const C = { night: "#0B1B3F", night2: "#132A5C", orange: "#FF7A1A", electric: "#1F6BFF", sky: "#8FB4FF" };

const BANNERS = {
  nouveautes: { eyebrow: "NOUVEAUTÉS &amp; ARRIVAGES", line: "Fraîchement arrivés sur la boutique", accent: C.electric },
  promotions: { eyebrow: "OFFRES DU MOMENT", line: "Les bons plans en cours", accent: C.orange },
  selection: { eyebrow: "LA SÉLECTION", line: "Nos coups de cœur du moment", accent: C.sky },
  saison: { eyebrow: "TEMPS FORTS", line: "Les rendez-vous de la saison", accent: C.orange },
};

function svg({ eyebrow, line, accent }) {
  // Motif « route » de la marque : trajectoire orange → bleu, points d'étape, grandes formes douces.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.night}"/><stop offset="1" stop-color="${C.night2}"/></linearGradient>
    <linearGradient id="route" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.orange}"/><stop offset="1" stop-color="${C.electric}"/></linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <circle cx="1040" cy="90" r="260" fill="${accent}" opacity="0.10"/>
  <circle cx="1120" cy="420" r="180" fill="${C.electric}" opacity="0.10"/>
  <path d="M 860 410 C 940 410, 950 280, 1010 270 S 1090 130, 1150 110" fill="none" stroke="url(#route)" stroke-width="10" stroke-linecap="round"/>
  <circle cx="860" cy="410" r="14" fill="${C.orange}"/><circle cx="1010" cy="270" r="12" fill="#fff"/><circle cx="1150" cy="120" r="14" fill="${C.electric}"/>
  <rect x="80" y="182" width="64" height="6" rx="3" fill="${accent}"/>
  <text x="80" y="160" font-family="Inter, DejaVu Sans, sans-serif" font-size="26" font-weight="700" letter-spacing="4" fill="${accent}">${eyebrow}</text>
  <text x="80" y="256" font-family="Inter, DejaVu Sans, sans-serif" font-size="46" font-weight="800" fill="#fff">${line}</text>
  <text x="80" y="312" font-family="Inter, DejaVu Sans, sans-serif" font-size="24" font-weight="500" fill="#C3D7FF">Quick<tspan fill="${C.orange}">Ship</tspan>Deals · livraison en France</text>
</svg>`;
}

for (const [key, b] of Object.entries(BANNERS)) {
  await sharp(Buffer.from(svg(b)))
    .jpeg({ quality: 82, mozjpeg: true, progressive: true })
    .toFile(path.join(root, `public/newsletter/banniere-${key}.jpg`));
  console.log(`public/newsletter/banniere-${key}.jpg`);
}
