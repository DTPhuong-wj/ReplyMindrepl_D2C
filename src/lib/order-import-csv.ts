/** Parse a bounded RFC-4180-style CSV for the order import form. */
export function parseOrderCsv(text: string): Record<string, unknown>[] {
  const lines: string[][] = []; let record: string[] = []; let field = ""; let quoted = false;
  const csv = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < csv.length; i++) {
    const char = csv[i];
    if (quoted) {
      if (char === '"' && csv[i + 1] === '"') { field += '"'; i++; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') {
      if (field) throw new Error("Dấu nháy CSV không hợp lệ.");
      quoted = true;
    } else if (char === ",") { record.push(field); field = ""; }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && csv[i + 1] === "\n") i++;
      record.push(field); field = "";
      if (record.some(value => value.trim())) lines.push(record);
      record = [];
    } else field += char;
  }
  if (quoted) throw new Error("Chuỗi CSV chưa đóng dấu nháy.");
  record.push(field); if (record.some(value => value.trim())) lines.push(record);
  const headers = lines.shift()?.map(s => s.trim()) ?? [];
  if (!headers.length || new Set(headers).size !== headers.length) throw new Error("Dòng tiêu đề CSV không hợp lệ.");
  return lines.map((values, index) => {
    if (values.length !== headers.length) throw new Error(`Dòng ${index + 2} có số cột không khớp.`);
    const row: Record<string, unknown> = Object.fromEntries(headers.map((header, i) => [header, values[i].trim()]));
    try { row.items = JSON.parse(String(row.items)); } catch { throw new Error(`Cột items ở dòng ${index + 2} phải là JSON hợp lệ.`); }
    if (!/^\d+$/.test(String(row.totalAmount))) throw new Error(`Tổng tiền ở dòng ${index + 2} phải là số nguyên.`);
    row.totalAmount = Number(row.totalAmount);
    for (const key of ["shippingAddress", "trackingNumber"]) if (row[key] === "") row[key] = null;
    return row;
  });
}
