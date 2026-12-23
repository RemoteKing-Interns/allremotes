import { NextResponse } from "next/server";
import { getPublicProducts, type ProductRecord } from "@/lib/public-site";
import { generateProductSlugUrl } from "@/lib/server-products";
import { getSiteUrl } from "@/lib/site-url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Google Merchant Center product feed (RSS 2.0 + Google namespace).
// Register in GMC: Products -> Feeds -> Scheduled fetch -> https://www.allremotes.com.au/api/feeds/google
// Free listings surface products in Google Shopping/Images without ad spend.

const S3_BUCKET_URL = "https://allremotes.s3.ap-southeast-2.amazonaws.com";

type FeedProduct = ProductRecord & { cat1?: string; cat2?: string };

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function stripHtml(value: string): string {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeImageUrl(image: string | undefined, sku: string | undefined): string {
  if (!image) {
    return sku ? `${S3_BUCKET_URL}/images/${sku}-1.png` : "";
  }
  if (image.startsWith("http")) return image.split("?")[0]; // stable URL without cache-busting query
  if (image.startsWith("/remotes/")) {
    const filename = image.split("/").pop() || "";
    return `${S3_BUCKET_URL}/images/remotes/${filename}`;
  }
  if (image.startsWith("/images/")) {
    const filename = image.split("/").pop() || "";
    return `${S3_BUCKET_URL}/images/${filename}`;
  }
  return image.startsWith("/") ? `${S3_BUCKET_URL}${image}` : image;
}

function pickImages(product: FeedProduct): string[] {
  const sku = product.sku || product.rk_sku;
  const list = Array.isArray(product.images) && product.images.length > 0
    ? product.images
    : product.image
      ? [product.image]
      : [];
  const normalized = list
    .map((img) => normalizeImageUrl(img, sku))
    .filter((u) => u && u.startsWith("http"));
  // Reorder so the primary image comes first
  const idx = Math.min(Math.max(product.imgIndex ?? 0, 0), Math.max(normalized.length - 1, 0));
  if (normalized.length > 1 && idx > 0) {
    const [primary] = normalized.splice(idx, 1);
    normalized.unshift(primary);
  }
  return normalized;
}

function toItem(product: FeedProduct, siteUrl: string): string | null {
  const id = product.id != null ? String(product.id) : "";
  const name = (product.name || "").trim();
  const price = Number(product.price) || 0;
  const images = pickImages(product);
  if (!id || !name || price <= 0 || images.length === 0) return null;

  const sku = product.sku || product.rk_sku || "";
  const link = `${siteUrl}${generateProductSlugUrl(id, name, sku)}`;
  const description = stripHtml(product.description || "") || `Buy ${name} at ALLREMOTES Australia — fast shipping, 30-day returns, 12-month warranty.`;
  const availability = product.inStock !== false ? "in stock" : "out of stock";
  const brand = (product.brand || "").trim() || "ALLREMOTES";

  const compare = Number(product.comparePrice) || 0;
  const onSale = compare > price;

  const lines = [
    `      <g:id>${escapeXml(id)}</g:id>`,
    `      <title>${escapeXml(name.slice(0, 150))}</title>`,
    `      <link>${escapeXml(link)}</link>`,
    `      <g:description>${escapeXml(description.slice(0, 5000))}</g:description>`,
    `      <g:image_link>${escapeXml(images[0])}</g:image_link>`,
    ...images.slice(1, 11).map((img) => `      <g:additional_image_link>${escapeXml(img)}</g:additional_image_link>`),
    `      <g:price>${(onSale ? compare : price).toFixed(2)} AUD</g:price>`,
    ...(onSale ? [`      <g:sale_price>${price.toFixed(2)} AUD</g:sale_price>`] : []),
    `      <g:availability>${availability}</g:availability>`,
    // Free untracked letter shipping applies to everything sold today (all small parts).
    // If bulky items are ever stocked, carve them out in GMC or per-item here.
    `      <g:shipping>`,
    `        <g:country>AU</g:country>`,
    `        <g:price>0.00 AUD</g:price>`,
    `      </g:shipping>`,
    `      <g:condition>new</g:condition>`,
    `      <g:brand>${escapeXml(brand)}</g:brand>`,
    // Aftermarket/compatible parts carry no GTIN; SKU stands in as MPN
    `      <g:identifier_exists>no</g:identifier_exists>`,
  ];

  const productType = [product.cat1, product.cat2].filter(Boolean).join(" > ") || (typeof product.category === "string" ? product.category : "");
  if (productType) lines.push(`      <g:product_type>${escapeXml(productType)}</g:product_type>`);

  return `    <item>\n${lines.join("\n")}\n    </item>`;
}

export async function GET() {
  try {
    const siteUrl = getSiteUrl();
    const products = await getPublicProducts();
    const items = products
      .map((p) => toItem(p, siteUrl))
      .filter((x): x is string => Boolean(x));

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>ALLREMOTES Product Feed</title>
    <link>${escapeXml(siteUrl)}</link>
    <description>Replacement garage door, gate and automotive remotes — Australia</description>
${items.join("\n")}
  </channel>
</rss>`;

    return new NextResponse(xml, {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600, s-maxage=3600",
      },
    });
  } catch (error) {
    console.error("Google feed generation failed:", error);
    return NextResponse.json({ error: "Feed unavailable" }, { status: 500 });
  }
}
