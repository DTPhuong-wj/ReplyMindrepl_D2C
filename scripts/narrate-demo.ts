/** Generate Vietnamese narration and mux it onto a recorded demo. */
import { EdgeTTS } from "node-edge-tts";
import ffmpegPath from "ffmpeg-static";
import { mkdir, readFile, rm, stat, rename } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { z } from "zod";
import { scenes } from "./demo-scenes.mjs";

const root = path.resolve("docs/demo");
const audioDir = path.join(root, "audio");
const input = path.join(root, "replymind-d2c-demo.webm");
const output = path.join(root, "replymind-d2c-demo-voiced.mp4");
const temp = path.join(root, "replymind-d2c-demo-voiced.tmp.mp4");
const timestampsPath = path.join(root, "timestamps.json");
const voice = process.env.DEMO_TTS_VOICE || "vi-VN-HoaiMyNeural";
const rate = process.env.DEMO_TTS_RATE || "-5%";
const smoke = process.argv.includes("--smoke");
const allowedVoices = ["vi-VN-HoaiMyNeural", "vi-VN-NamMinhNeural"];
const stampSchema = z.object({ scenes: z.array(z.object({ scene: z.number().int().min(1).max(scenes.length), startSec: z.number().finite().nonnegative() })).length(scenes.length) });
const files = scenes.map((_, i) => path.join(audioDir, `scene-${i + 1}.mp3`));
if (!ffmpegPath) throw new Error("Không tìm thấy ffmpeg-static.");
const ffmpeg = ffmpegPath;

function duration(file: string): number {
  const run = spawnSync(ffmpeg, ["-hide_banner", "-i", file], { encoding: "utf8", windowsHide: true });
  const match = run.stderr?.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!match) throw new Error("Không đọc được thời lượng tệp âm thanh hoặc video.");
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
}
async function main(): Promise<void> {
  if (!allowedVoices.includes(voice) || !/^[+-]\d{1,2}%$/.test(rate)) throw new Error("Giọng đọc hoặc tốc độ TTS không hợp lệ.");
  if (!smoke) {
    try { if (!(await stat(input)).isFile()) throw new Error("Không phải tệp video."); }
    catch { throw new Error("Chưa có video WebM. Hãy chạy npm run demo:record trước."); }
  }
  await mkdir(audioDir, { recursive: true });
  const count = smoke ? 1 : scenes.length;
  for (let i = 0; i < count; i++) {
    await new EdgeTTS({ voice, lang: "vi-VN", rate, timeout: 30000 }).ttsPromise(scenes[i].text, files[i]);
    if ((await stat(files[i])).size < 1000) throw new Error(`Không nhận được âm thanh hợp lệ cho cảnh ${i + 1}.`);
    console.log(`Đã tạo giọng đọc cảnh ${i + 1}.`);
  }
  if (smoke) { console.log(`Đã kiểm tra giọng đọc và ffmpeg: ${duration(files[0]).toFixed(1)} giây.`); return; }
  let starts = scenes.map(scene => scene.startSec);
  try {
    const parsed = stampSchema.parse(JSON.parse(await readFile(timestampsPath, "utf8")));
    const ordered = parsed.scenes.slice().sort((a, b) => a.scene - b.scene);
    if (new Set(ordered.map(item => item.scene)).size !== scenes.length || ordered.some((item, i) => i > 0 && item.startSec <= ordered[i - 1].startSec)) throw new Error("Mốc thời gian không theo thứ tự.");
    starts = ordered.map(item => item.startSec);
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") console.log("Không có mốc thực tế; dùng thời gian mặc định.");
    else throw new Error("Tệp mốc thời gian không hợp lệ; hãy quay lại video.");
  }
  const durations = files.map(duration);
  const delays: number[] = [];
  for (let i = 0; i < files.length; i++) {
    delays[i] = Math.max(starts[i], i ? delays[i - 1] + durations[i - 1] + 0.2 : 0);
    if (delays[i] > starts[i] + 0.5) console.warn(`Cảnh ${i + 1} lùi ${(delays[i] - starts[i]).toFixed(1)} giây để tránh chồng tiếng; cần xem lại đồng bộ hình.`);
  }
  const videoDuration = duration(input);
  const last = files.length - 1;
  const extra = Math.max(0, delays[last] + durations[last] + 0.5 - videoDuration);
  const filters = files.map((_, i) => `[${i + 1}:a]adelay=${Math.round(delays[i] * 1000)}:all=1[a${i}]`);
  filters.push(`${files.map((_, i) => `[a${i}]`).join("")}amix=inputs=${files.length}:duration=longest:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[aout]`);
  filters.push(`[0:v]tpad=stop_mode=clone:stop_duration=${extra.toFixed(3)}[vout]`);
  const args = ["-y", "-i", input, ...files.flatMap(file => ["-i", file]), "-filter_complex", filters.join(";"), "-map", "[vout]", "-map", "[aout]", "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", temp];
  const run = spawnSync(ffmpeg, args, { encoding: "utf8", windowsHide: true, maxBuffer: 10 * 1024 * 1024 });
  if (run.error || run.status !== 0) throw new Error("FFmpeg không thể ghép âm thanh; kiểm tra video và âm thanh nguồn.");
  const info = spawnSync(ffmpeg, ["-hide_banner", "-i", temp], { encoding: "utf8", windowsHide: true });
  if (!/Video:\s*h264/i.test(info.stderr ?? "") || !/Audio:\s*aac/i.test(info.stderr ?? "")) throw new Error("Video xuất ra thiếu hình H.264 hoặc tiếng AAC.");
  await rename(temp, output);
  for (const file of files) await rm(file, { force: true });
  console.log(`Đã tạo video có tiếng: ${output}`);
}
main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Không thể tạo thuyết minh.");
  process.exitCode = 1;
});
