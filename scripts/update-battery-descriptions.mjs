// Regenerates battery product descriptions + spec tables with the details
// customers actually search for: voltage, capacity, chemistry, dimensions,
// equivalents and device-specific uses.
// Usage: node scripts/update-battery-descriptions.mjs [--write]
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
import { MongoClient } from "mongodb";

const SPECS = {
  // Lithium coin cells — 3V
  CR1220: { v: "3V", chem: "Lithium", cap: "40mAh", dims: "12.5mm diameter × 2.0mm thick", equiv: ["DL1220", "ECR1220", "BR1220"], uses: "slim watches, calculators, small key fobs, digital thermometers and compact electronics" },
  CR1616: { v: "3V", chem: "Lithium", cap: "55mAh", dims: "16mm diameter × 1.6mm thick", equiv: ["DL1616", "ECR1616"], uses: "Honda and other car key fobs, slim watches, calculators and small electronics" },
  CR1620: { v: "3V", chem: "Lithium", cap: "75mAh", dims: "16mm diameter × 2.0mm thick", equiv: ["DL1620", "ECR1620"], uses: "car key fobs (Mazda, Peugeot and others), watches, medical devices and small electronics" },
  CR1632: { v: "3V", chem: "Lithium", cap: "140mAh", dims: "16mm diameter × 3.2mm thick", equiv: ["DL1632", "ECR1632"], uses: "Toyota and Lexus key fobs, other car keys, Bluetooth trackers, medical devices and watches" },
  CR2016: { v: "3V", chem: "Lithium", cap: "90mAh", dims: "20mm diameter × 1.6mm thick", equiv: ["DL2016", "ECR2016"], uses: "car key fobs (Toyota, Holden/GM and others), slim watches, calculators and garage remotes" },
  CR2025: { v: "3V", chem: "Lithium", cap: "165mAh", dims: "20mm diameter × 2.5mm thick", equiv: ["DL2025", "ECR2025", "BR2025"], uses: "car key fobs (Mercedes-Benz, Volkswagen, BMW and others), watches, calculators and garage remotes" },
  CR2032: { v: "3V", chem: "Lithium", cap: "220mAh", dims: "20mm diameter × 3.2mm thick", equiv: ["DL2032", "ECR2032", "BR2032"], uses: "Apple AirTag, car key fobs, garage door remotes, computer motherboards (CMOS), kitchen scales, watches and fitness devices" },
  CR2430: { v: "3V", chem: "Lithium", cap: "300mAh", dims: "24.5mm diameter × 3.0mm thick", equiv: ["DL2430", "ECR2430"], uses: "watches, fitness devices, medical equipment, some gate and garage remotes" },
  CR2450: { v: "3V", chem: "Lithium", cap: "620mAh", dims: "24.5mm diameter × 5.0mm thick", equiv: ["DL2450", "ECR2450"], uses: "dive computers, key fobs, wireless sensors, medical devices and LED candles" },
  // Silver oxide watch cells — 1.55V
  SR416SW: { v: "1.55V", chem: "Silver Oxide", cap: "8mAh", dims: "4.8mm diameter × 1.6mm thick", equiv: ["337"], uses: "small and slim watches" },
  SR516SW: { v: "1.55V", chem: "Silver Oxide", cap: "11mAh", dims: "5.8mm diameter × 1.6mm thick", equiv: ["317"], uses: "slim watches" },
  SR521SW: { v: "1.55V", chem: "Silver Oxide", cap: "16mAh", dims: "5.8mm diameter × 2.1mm thick", equiv: ["379", "AG0"], uses: "watches and small electronics" },
  SR527SW: { v: "1.55V", chem: "Silver Oxide", cap: "21mAh", dims: "5.8mm diameter × 2.7mm thick", equiv: ["319"], uses: "watches" },
  SR616SW: { v: "1.55V", chem: "Silver Oxide", cap: "16mAh", dims: "6.8mm diameter × 1.6mm thick", equiv: ["321"], uses: "slim watches and small electronics" },
  SR621SW: { v: "1.55V", chem: "Silver Oxide", cap: "23mAh", dims: "6.8mm diameter × 2.1mm thick", equiv: ["364", "AG1"], uses: "watches and calculators" },
  SR626SW: { v: "1.55V", chem: "Silver Oxide", cap: "28mAh", dims: "6.8mm diameter × 2.6mm thick", equiv: ["377", "AG4"], uses: "watches — one of the most common watch battery sizes — plus small electronics" },
  SR712SW: { v: "1.55V", chem: "Silver Oxide", cap: "10mAh", dims: "7.9mm diameter × 1.2mm thick", equiv: ["346"], uses: "ultra-slim watches" },
  SR721SW: { v: "1.55V", chem: "Silver Oxide", cap: "25mAh", dims: "7.9mm diameter × 2.1mm thick", equiv: ["362"], uses: "watches" },
  SR726SW: { v: "1.55V", chem: "Silver Oxide", cap: "32mAh", dims: "7.9mm diameter × 2.6mm thick", equiv: ["396", "AG2"], uses: "watches and small electronics" },
  SR916SW: { v: "1.55V", chem: "Silver Oxide", cap: "22mAh", dims: "9.5mm diameter × 1.6mm thick", equiv: ["373"], uses: "slim watches" },
  SR920SW: { v: "1.55V", chem: "Silver Oxide", cap: "38mAh", dims: "9.5mm diameter × 2.1mm thick", equiv: ["371", "AG6"], uses: "watches and calculators" },
  SR927SW: { v: "1.55V", chem: "Silver Oxide", cap: "55mAh", dims: "9.5mm diameter × 2.7mm thick", equiv: ["395", "AG7"], uses: "watches and medical devices" },
  SR936SW: { v: "1.55V", chem: "Silver Oxide", cap: "70mAh", dims: "9.5mm diameter × 3.6mm thick", equiv: ["394"], uses: "watches and larger watch-style electronics" },
  SR44: { v: "1.55V", chem: "Silver Oxide", cap: "150mAh", dims: "11.6mm diameter × 5.4mm thick", equiv: ["357", "303", "SR44W"], uses: "watches, cameras and medical instruments — a premium, longer-lasting silver oxide upgrade for devices that take LR44/A76" },
  // Alkaline & specialty
  LR44: { v: "1.5V", chem: "Alkaline", cap: "150mAh", dims: "11.6mm diameter × 5.4mm thick", equiv: ["A76", "AG13", "L1154"], uses: "toys, digital thermometers, calculators, laser pointers, watches, keychain lights and small electronics" },
  "23A": { v: "12V", chem: "Alkaline", cap: "55mAh", dims: "10.3mm diameter × 28.5mm long", equiv: ["A23", "MN21", "L1028", "8LR932"], uses: "garage door remotes, gate remotes, car alarm key fobs, wireless doorbells and security sensors" },
  "27A": { v: "12V", chem: "Alkaline", cap: "27mAh", dims: "8.0mm diameter × 28.2mm long", equiv: ["A27", "MN27", "L828"], uses: "garage door remotes, gate remotes, car alarm key fobs and wireless doorbells" },
  "4LR44": { v: "6V", chem: "Alkaline", cap: "150mAh", dims: "13mm diameter × 25.2mm long", equiv: ["A544", "28A", "PX28A", "4AG13"], uses: "dog bark collars, film cameras, medical devices and some older remotes" },
  "9V": { v: "9V", chem: "Alkaline", cap: null, dims: "standard 9V size (48.5mm × 26.5mm × 17.5mm)", equiv: ["6LR61", "MN1604"], uses: "smoke alarms, multimeters, guitar effects pedals, radios and wireless microphones" },
  AA: { v: "1.5V", chem: "Alkaline", cap: null, dims: "standard AA size (14.5mm × 50.5mm)", equiv: ["LR6", "MN1500"], uses: "TV remotes, toys, torches, clocks, wireless keyboards and mice" },
  AAA: { v: "1.5V", chem: "Alkaline", cap: null, dims: "standard AAA size (10.5mm × 44.5mm)", equiv: ["LR03", "MN2400"], uses: "TV remotes, clocks, torches, toys and wireless devices" },
};

const TIER1 = ["maxell", "panasonic"];

function parseModel(name) {
  const n = name.toUpperCase().replace(/\s+/g, "");
  const sr = n.match(/SR(\d{2,4})(SW|W)?/);
  if (sr && sr[1].length >= 2) {
    // Normalise to the full form used in SPECS — names carry e.g. SR626SW or SR44
    if (/SR44/.test(n)) return "SR44";
    return `SR${sr[1]}${sr[2] || "SW"}`;
  }
  if (/SR44/.test(n)) return "SR44";
  if (/LR44/.test(n)) return "LR44";
  const cr = n.match(/CR(\d{4})/);
  if (cr) return `CR${cr[1]}`;
  if (/BATTERY1220/.test(n)) return "CR1220";
  if (/23A/.test(n)) return "23A";
  if (/27A/.test(n)) return "27A";
  if (/6VOLT/.test(n)) return "4LR44";
  if (/9VOLT/.test(n)) return "9V";
  if (/AAA/.test(n)) return "AAA";
  if (/AA/.test(n)) return "AA";
  return null;
}

function parseCount(name) {
  const m = name.match(/pack\s*of\s*(\d+)/i) || name.match(/\b(\d+)\s*pack\b/i);
  if (m) return parseInt(m[1], 10);
  if (/1\s*piece|single\s*pack/i.test(name)) return 1;
  return null;
}

const isCoinCell = (model) => /^(CR|SR|LR)\d/.test(model);

function buildDescription({ name, brand, model, count, spec }) {
  const brandIsTier1 = TIER1.includes((brand || "").toLowerCase());
  const brandLabel = brand || "Quality";
  const genuine = brandIsTier1 ? `Genuine ${brandLabel} ` : `${brandLabel} `;
  const countLabel = `pack of ${count}`;
  const cellWord = isCoinCell(model) ? "coin/button cell" : "battery";
  const shelfLife =
    spec.chem === "Lithium"
      ? "up to 10 years of shelf life"
      : spec.chem === "Silver Oxide"
        ? "a long shelf life and stable voltage output"
        : "a long shelf life";

  const intro = `${genuine}${model} ${cellWord} — ${countLabel}. ${spec.chem} chemistry, ${spec.v}, ideal for ${spec.uses}. Fresh stock with ${shelfLife}.`;

  const specItems = [
    `<strong>Battery model:</strong> ${model}` + (spec.equiv.length ? ` (also replaces ${spec.equiv.join(", ")})` : ""),
    `<strong>Voltage:</strong> ${spec.v}`,
    `<strong>Chemistry:</strong> ${spec.chem}`,
    ...(spec.cap ? [`<strong>Capacity:</strong> ${spec.cap}`] : []),
    `<strong>Dimensions:</strong> ${spec.dims}`,
    `<strong>Count:</strong> ${count} × ${model} ${count > 1 ? "batteries" : "battery"}`,
  ];

  const li = (t) => `<li style="margin-bottom:0.35rem">${t}</li>`;
  const ul = (items) => `<ul style="margin-bottom:0.75rem;padding-left:1.25rem;list-style-type:disc">${items.map(li).join("")}</ul>`;

  return [
    `<h1 class="text-2xl font-bold text-neutral-900" style="margin-bottom:0.75rem">${name}</h1>`,
    `<br/><p style="margin-bottom:0.75rem">${intro}</p>`,
    `<br/><h2>What's Included</h2>`,
    ul([`${count} × ${brandLabel} ${model} battery (retail pack)`]),
    `<br/><h2>Key Specifications</h2>`,
    ul(specItems),
    `<br/><h2>Common Uses</h2>`,
    `<p style="margin-bottom:0.75rem">Commonly used in ${spec.uses}. Check the battery code printed on your existing battery — it must match ${model} or one of its equivalents (${spec.equiv.join(", ") || model}). If you are unsure, contact us with your old battery code or device model and we will confirm the right one.</p>`,
    `<br/><h2>Important Safety Information</h2>`,
    ul([
      `<strong>WARNING:</strong> Button/coin batteries are hazardous if swallowed and can cause severe or fatal injuries within 2 hours. Keep new and used batteries out of reach of children at all times.`,
      `If you suspect a battery has been swallowed or placed inside any part of the body, seek immediate medical attention.`,
    ]),
    `<br/><h2>Why Choose All Remotes?</h2>`,
    ul([
      `Australian owned and operated with fast Australia-wide shipping`,
      `${brandIsTier1 ? "Genuine brand-name batteries" : "Quality batteries"} with fresh stock`,
      `Friendly local support from a team that knows keys and remotes`,
      `Trade and wholesale pricing available for locksmiths and workshops`,
    ]),
  ].join("");
}

function buildSpecTable({ sku, brand, model, count, spec }) {
  const cell = `style="padding:0.75rem;text-align:left;border:1px solid #e5e7eb"`;
  const row = (k, v) => `<tr><td ${cell}>${k}</td><td ${cell}>${v}</td></tr>`;
  const rows = [
    row("Product Type", isCoinCell(model) ? "Coin / Button Cell Battery" : "Battery"),
    row("Battery Model", model),
    row("Voltage", spec.v),
    row("Chemistry", spec.chem),
    ...(spec.cap ? [row("Capacity", spec.cap)] : []),
    row("Dimensions", spec.dims),
    ...(spec.equiv.length ? [row("Also Replaces", spec.equiv.join(", "))] : []),
    row("Brand", brand || "—"),
    row("Pack Size", String(count)),
    row("SKU", sku),
  ].join("");
  return `<table style="width:100%;border-collapse:collapse;border:1px solid #e5e7eb;margin-bottom:1rem"><tr><th style="padding:0.75rem;text-align:left;border:1px solid #e5e7eb;background-color:#f3f4f6;font-weight:700">Specification</th><th style="padding:0.75rem;text-align:left;border:1px solid #e5e7eb;background-color:#f3f4f6;font-weight:700">Details</th></tr>${rows}</table>`;
}

const WRITE = process.argv.includes("--write");

const client = new MongoClient(process.env.MONGODB_URI);
await client.connect();
const db = client.db(process.env.MONGODB_DB || undefined);
const col = db.collection("products");
const docs = await col.find({ name: { $regex: /battery/i } }).toArray();

let updated = 0,
  skipped = 0;
const problems = [];
for (const doc of docs) {
  const name = doc.name || "";
  const model = parseModel(name);
  const count = parseCount(name);
  const specKey = model && SPECS[model] ? model : model ? model.replace(/(SW|W)$/, "") : null;
  const spec = specKey && SPECS[specKey] ? SPECS[specKey] : model && SPECS[model] ? SPECS[model] : null;

  if (!model || !count || !spec) {
    skipped++;
    problems.push(`SKIP ${doc.sku} "${name}" — model=${model} count=${count} spec=${!!spec}`);
    continue;
  }
  const brand = (doc.brand || "").trim();
  const finalModel = SPECS[model] ? model : specKey;
  const description = buildDescription({ name, brand, model: finalModel, count, spec });
  const specification = buildSpecTable({ sku: doc.sku, brand, model: finalModel, count, spec });

  if (!WRITE) {
    if (updated === 0) {
      console.log(`\n########## DRY-RUN SAMPLE: ${doc.sku} — ${name}\n--- DESCRIPTION:\n${description}\n--- SPEC TABLE:\n${specification}\n`);
    }
    updated++;
    continue;
  }

  await col.updateOne(
    { _id: doc._id },
    { $set: { description, specification, lastUpdated: new Date().toISOString(), lastUpdatedBy: "battery-spec-script" } }
  );
  updated++;
}

console.log(`\n${WRITE ? "UPDATED" : "would update"}: ${updated}, skipped: ${skipped}`);
problems.forEach((p) => console.log(p));
await client.close();
