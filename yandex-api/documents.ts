import assets from "./document-files.json";
import { canDownload, type DocumentAsset, type DownloadPurchase } from "../src/lib/document-delivery";

type PaidOrder = { user_id?: unknown; status?: unknown; mode?: unknown; docs?: unknown };
const failure = (statusCode: number, message: string) => Object.assign(new Error(message), { statusCode });

/** Only server-read orders grant access; client cabinet entries never grant downloads. */
export function documentForPaidOrders(userId: string | undefined, id: string, orders: PaidOrder[]): DocumentAsset {
  if (!userId) throw failure(401, "Войдите в личный кабинет.");
  if (!Object.hasOwn(assets, id)) throw failure(404, "Документ не найден.");
  const purchases: DownloadPurchase[] = [];
  for (const order of orders) {
    if (order.user_id !== userId || order.status !== "paid" || (order.mode !== "single" && order.mode !== "complex")) continue;
    let docs: unknown = order.docs;
    if (typeof docs === "string") {
      try { docs = JSON.parse(docs); } catch { continue; }
    }
    if (!Array.isArray(docs) || !docs.every((item) => typeof item === "string")) continue;
    purchases.push({ mode: order.mode, docs });
  }
  if (!canDownload(purchases, id)) throw failure(403, "Документ не входит в вашу оплаченную покупку.");
  const asset = (assets as Record<string, DocumentAsset>)[id];
  if (!asset) throw failure(404, "Документ не найден.");
  return asset;
}