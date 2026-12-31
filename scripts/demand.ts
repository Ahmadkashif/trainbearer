/** Draws docs/demand.svg from our own estimates. None of these shares was measured. */
import { writeFileSync } from "node:fs";
const REACH = 8000;
const COST = 4.2;
const points = [[19, 0.12], [29, 0.1], [39, 0.07], [59, 0.035], [99, 0.01]].map(([price, share]) => ({ price, buyers: REACH * share, income: REACH * share * price, left: REACH * share * (price - COST) }));
console.table(points);
const X = (n: number) => 70 + (n / 1000) * 520;
const Y = (p: number) => 330 - (p / 110) * 280;
const line = points.map((p) => `${X(p.buyers)},${Y(p.price)}`).join(" ");
writeFileSync(new URL("../docs/demand.svg", import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" font-family="Arial, sans-serif" font-size="13" fill="#101B4D" role="img" aria-label="Estimated buyers at five monthly prices, with the cost to serve one customer">
<rect width="640" height="400" fill="#fff"/><text x="70" y="26" font-size="16" font-weight="700">Our estimate: buyers at five monthly prices (not measured)</text>
${[0, 25, 50, 75, 100].map((p) => `<path d="M70 ${Y(p)}H590" stroke="#D5DBEC"/><text x="60" y="${Y(p) + 4}" text-anchor="end">$${p}</text>`).join("")}
${[0, 250, 500, 750, 1000].map((n) => `<text x="${X(n)}" y="350" text-anchor="middle">${n}</text>`).join("")}
<text x="330" y="376" text-anchor="middle">Paying planners</text>
<path d="M70 ${Y(COST)}H590" stroke="#12694A" stroke-width="3"/><text x="590" y="${Y(COST) - 7}" text-anchor="end" fill="#12694A">Cost to serve one customer, about $${COST.toFixed(2)}</text>
<polyline points="${line}" fill="none" stroke="#1D3BB3" stroke-width="3"/>
${points.map((p) => `<circle cx="${X(p.buyers)}" cy="${Y(p.price)}" r="${p.price === 29 ? 8 : 5}" fill="${p.price === 29 ? "#B3154F" : "#1D3BB3"}"/><text x="${X(p.buyers) + 12}" y="${Y(p.price) - 9}">$${p.price}: ${p.buyers}</text>`).join("")}
</svg>
`);
