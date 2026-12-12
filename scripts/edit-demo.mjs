/** Non-destructive edit of the verified recording: shorten silent waits and center mobile. */
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile, writeFile, rename, mkdtemp, rm } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import ffmpeg from "ffmpeg-static";

const root = path.resolve("docs/demo");
const input = path.join(root, "replymind-d2c-demo-voiced.mp4");
const output = path.join(root, "replymind-d2c-demo-edited.mp4");
const temporary = path.join(root, "replymind-d2c-demo-edited.tmp.mp4");
const metadata = path.join(root, "replymind-d2c-demo-edited-timestamps.json");
const expectedHash = "24d5dbc8139489de1d5071afca5eb991b6d6b7948e5a233bc1946ca55b2bb4aa";
const segments = [
  { start: 0, end: 6, speed: 1 },
  { start: 6, end: 7.6, speed: 1, zoom: true },
  { start: 7.6, end: 54, speed: 1 },
  { start: 54, end: 84, speed: 8 },
  { start: 84, end: 112, speed: 1 },
  { start: 112, end: 128, speed: 4 },
  { start: 128, end: 264, speed: 1 },
  { start: 264, end: 304, speed: 8 },
  { start: 304, end: 379.48, speed: 1 },
  { start: 379.48, end: 396.12, speed: 1, mobile: true },
];
if (!ffmpeg) throw new Error("Thiếu ffmpeg-static.");
async function hashFile(file) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
}
function run(args) {
  const result = spawnSync(ffmpeg, args, { encoding: "utf8", maxBuffer: 8 * 1024 * 1024, windowsHide: true });
  if (result.error || result.status !== 0) throw new Error(`FFmpeg không hoàn tất: ${(result.stderr || result.error?.message || "lỗi không xác định").slice(-1500)}`);
  return result.stderr || "";
}
function mapTime(time) {
  let elapsed = 0;
  for (const segment of segments) {
    if (time <= segment.end) return elapsed + Math.max(0, time - segment.start) / segment.speed;
    elapsed += segment.outputDuration ?? (segment.end - segment.start) / segment.speed;
  }
  return elapsed;
}
async function main() {
  if (await hashFile(input) !== expectedHash) throw new Error("Video nguồn đã thay đổi; cần kiểm tra lại các khoảng chờ trước khi biên tập.");
  const probe = run(["-hide_banner", "-i", input, "-af", "silencedetect=noise=-38dB:d=1.5", "-vn", "-f", "null", "-"]);
  const silence = [...probe.matchAll(/silence_start:\s*([\d.]+)[\s\S]*?silence_end:\s*([\d.]+)/g)].map(match => [Number(match[1]), Number(match[2])]);
  for (const part of segments.filter(segment => segment.speed > 1)) {
    if (!silence.some(([start, end]) => part.start >= start + 0.2 && part.end <= end - 0.2)) throw new Error(`Khoảng ${part.start}–${part.end}s có thể chứa lời thuyết minh; đã dừng.`);
  }
  const workDir = await mkdtemp(path.join(root, ".edit-work-"));
  if (!workDir.startsWith(`${root}${path.sep}.edit-work-`)) throw new Error("Đường dẫn thư mục tạm không hợp lệ.");
  try {
    const parts = [];
    for (const [i, part] of segments.entries()) {
      const file = path.join(workDir, `part-${String(i).padStart(2, "0")}.mp4`);
      const framing = part.mobile ? ",crop=390:844:0:0,pad=1440:900:525:28:color=0xE8EEF6,drawbox=x=523:y=26:w=394:h=848:color=0xCBD5E1:t=2" : part.zoom ? ",crop=1280:800:80:60,scale=1440:900:flags=lanczos" : "";
      const vf = `setpts=(PTS-STARTPTS)/${part.speed}${framing},eq=contrast=1.025:saturation=1.04:brightness=0.002,unsharp=3:3:0.22:3:3:0`;
      const af = `asetpts=PTS-STARTPTS${part.speed > 1 ? `,atempo=${part.speed}` : ""}`;
      run(["-y", "-v", "error", "-ss", String(part.start), "-t", String(part.end - part.start), "-i", input, "-vf", vf, "-af", af, "-c:v", "libx264", "-preset", "fast", "-threads", "4", "-crf", "19", "-r", "25", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", file]);
      const inspect = spawnSync(ffmpeg, ["-hide_banner", "-i", file], { encoding: "utf8", windowsHide: true });
      const found = inspect.stderr?.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
      if (!found) throw new Error(`Không xác định được thời lượng đoạn ${i + 1}.`);
      part.outputDuration = Number(found[1]) * 3600 + Number(found[2]) * 60 + Number(found[3]);
      parts.push(file);
      console.log(`Đã biên tập đoạn ${i + 1}/${segments.length}.`);
    }
    const list = path.join(workDir, "segments.ffconcat");
    await writeFile(list, `ffconcat version 1.0\n${parts.map(file => `file '${file.replace(/\\/g, "/").replace(/'/g, "'\\''")}'`).join("\n")}\n`);
    const assembled = path.join(workDir, "assembled.mp4");
    run(["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", assembled]);
    // Rebuild audio separately: video framing cuts must not interrupt narration.
    const audioParts = [
      [0, 54, 1], [54, 84, 8], [84, 112, 1], [112, 128, 4],
      [128, 264, 1], [264, 304, 8], [304, 396.12, 1],
    ];
    const filters = audioParts.map(([start, end, speed], i) =>
      `[1:a]atrim=start=${start}:end=${end},asetpts=PTS-STARTPTS${speed > 1 ? `,atempo=${speed}` : ""}[a${i}]`
    );
    filters.push(`${audioParts.map((_, i) => `[a${i}]`).join("")}concat=n=${audioParts.length}:v=0:a=1,apad[aout]`);
    run(["-y", "-v", "error", "-i", assembled, "-i", input, "-filter_complex", filters.join(";"), "-map", "0:v:0", "-map", "[aout]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", "-movflags", "+faststart", temporary]);
    run(["-v", "error", "-i", temporary, "-f", "null", "-"]);
    const original = JSON.parse(await readFile(path.join(root, "timestamps.json"), "utf8"));
    if (!Array.isArray(original.scenes) || original.scenes.length !== 7 || original.scenes.some(scene => typeof scene.startSec !== "number")) throw new Error("Thiếu mốc thời gian gốc hợp lệ.");
    const mapped = original.scenes.map(scene => ({ scene: scene.scene, startSec: Number(mapTime(scene.startSec).toFixed(2)) }));
    await rename(temporary, output);
    await writeFile(metadata, JSON.stringify({ scenes: mapped, sourceSha256: expectedHash }, null, 2));
    console.log(`Đã biên tập: ${output}`);
    console.log(`Thời lượng dự kiến: ${segments.reduce((sum, part) => sum + part.outputDuration, 0).toFixed(2)} giây; giữ nguyên toàn bộ lời thuyết minh.`);
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}
main().catch(error => { console.error(error instanceof Error ? error.message : "Không thể biên tập video."); process.exitCode = 1; });
