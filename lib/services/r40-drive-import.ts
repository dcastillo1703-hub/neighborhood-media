const folder = "1THbwP-xnQDrDsbsuTEMhQ9NrDjv_D13g";
type DriveFile = { id: string; name: string; mimeType: string };
const docType = "application/vnd.google-apps.document";
function titleKey(title: string) {
  return title.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

export function pairR40Files(files: DriveFile[]) {
  const captions = new Map<string, DriveFile[]>();
  const media = new Map<string, DriveFile[]>();
  for (const file of files) {
    const caption = [docType, "text/plain"].includes(file.mimeType);
    if (!caption && !/^(image|video)\//.test(file.mimeType)) continue;
    const stem = file.name.replace(/\.[^.]+$/, "");
    const key = titleKey(caption ? (file.mimeType === docType ? file.name : stem).replace(/\s*[-–—]\s*caption$/i, "") : stem);
    const group = caption ? captions : media;
    group.set(key, [...(group.get(key) ?? []), file]);
  }
  return [...media].flatMap(([key, items]) => {
    const docs = captions.get(key);
    return items.length === 1 && docs?.length === 1 ? [{ media: items[0], caption: docs[0] }] : [];
  });
}

export async function readR40ApprovalPairs(accessToken: string) {
  const headers = { Authorization: `Bearer ${accessToken}` };
  async function read(url: URL) {
    const response = await fetch(url, { headers, cache: "no-store" });
    if (!response.ok) throw new Error(`Drive import failed (${response.status})`);
    return response;
  }
  const files: DriveFile[] = [];
  const url = new URL("https://www.googleapis.com/drive/v3/files");
  url.search = new URLSearchParams({ q: `'${folder}' in parents and trashed = false`, fields: "nextPageToken,incompleteSearch,files(id,name,mimeType)", pageSize: "1000" }).toString();
  for (;;) {
    const page = await (await read(url)).json();
    if (page.incompleteSearch) throw new Error("Drive returned an incomplete folder listing");
    files.push(...page.files);
    if (!page.nextPageToken) break;
    url.searchParams.set("pageToken", page.nextPageToken);
  }
  const posts = [];
  for (const { media, caption } of pairR40Files(files)) {
    const base = "https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(caption.id);
    const endpoint = caption.mimeType === docType ? base + "/export?mimeType=text%2Fplain" : base + "?alt=media";
    const text = (await (await read(new URL(endpoint))).text()).trim();
    if (text) posts.push({ media, captionId: caption.id, caption: text });
  }
  return posts;
}
