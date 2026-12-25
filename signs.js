// Two signs show live data. Each falls back to the snapshot in data/.
const snapshot = (name) => getJson(new URL(`data/${name}.json`, script));
const script = document.currentScript.src;
const getJson = (url) => fetch(url, { signal: AbortSignal.timeout(5000) }).then((r) => {
  if (!r.ok) throw new Error(r.status);
  return r.json();
});
const comma = (n, digits) => n.toFixed(digits).replace(".", ",");

function drawPrices(trends) {
  const series = Object.entries(trends).filter(([name, p]) => p.length > 1 && name !== "Óskilgreint");
  const days = series.flatMap(([, p]) => p.map(([d]) => Date.parse(d)));
  const values = series.flatMap(([, p]) => p.map(([, v]) => v));
  const [d0, d1] = [Math.min(...days), Math.max(...days)];
  const [v0, v1] = [Math.min(...values), Math.max(...values)];
  const x = (d) => 345 + ((Date.parse(d) - d0) / (d1 - d0)) * 625;
  const y = (v) => 180 - ((v - v0) / (v1 - v0)) * 128;
  const last = (p) => p[p.length - 1];
  series.sort((a, b) => last(a[1])[1] - last(b[1])[1]);
  const line = (p) => `M${p.map(([d, v]) => `${x(d).toFixed(1)} ${y(v).toFixed(1)}`).join("L")}`;

  const svg = document.getElementById("lines");
  svg.innerHTML = series.map(([, p]) => `<path pathLength="1" d="${line(p)}"/>`).join("")
    + '<path pathLength="1" class="picked"/><circle r="6.5"/>';
  const sign = svg.closest(".sign");
  const months = ["janúar", "febrúar", "mars", "apríl", "maí", "júní", "júlí", "ágúst", "september", "október", "nóvember", "desember"];

  function pick([name, p]) {
    const change = Math.round((last(p)[1] / p[0][1] - 1) * 1000) / 10;
    const [, month, day] = p[0][0].split("-").map(Number);
    const amount = change ? `${change < 0 ? "−" : "+"}${comma(Math.abs(change), 1)}%` : "óbreytt";
    svg.querySelector(".picked").setAttribute("d", line(p));
    svg.querySelector("circle").setAttribute("cx", x(last(p)[0]));
    svg.querySelector("circle").setAttribute("cy", y(last(p)[1]));
    sign.classList.toggle("up", change > 0);
    sign.classList.toggle("down", change < 0);
    document.getElementById("top").textContent = `${name} ${amount} síðan ${day}. ${months[month - 1]}`;
  }

  // Height picks by rank, not by nearest line: most lines sit too close to aim at.
  sign.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const box = sign.getBoundingClientRect();
    const fromBottom = 1 - (e.clientY - box.top) / box.height;
    pick(series[Math.max(0, Math.min(series.length - 1, Math.floor(fromBottom * series.length)))]);
  });
  sign.addEventListener("pointerleave", () => pick(last(series)));
  pick(last(series));
}

function showRates({ rates }) {
  document.getElementById("eur").textContent = comma(1 / rates.EUR, 2);
  document.getElementById("rates").innerHTML = ["USD", "NOK", "GBP", "SEK", "DKK", "CAD"]
    .map((c) => `<div><dt>${c}</dt><dd>${comma(1 / rates[c], 2)}</dd></div>`).join("");
}

getJson("/Kronan-verdsaga/data/category-trends.json").then(drawPrices)
  .catch(() => snapshot("trends").then(drawPrices)).catch(() => {});
getJson("https://api.frankfurter.dev/v1/latest?base=ISK&symbols=EUR,USD,GBP,DKK,NOK,SEK,CAD").then(showRates)
  .catch(() => snapshot("rates").then(showRates)).catch(() => {});
