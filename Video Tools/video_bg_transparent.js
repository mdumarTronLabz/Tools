import ffmpeg from "fluent-ffmpeg";
import { spawn } from "child_process";
import path from "path";
import os from "os";
import fs from "fs/promises";

ffmpeg.setFfmpegPath("C:/ffmpeg/bin/ffmpeg.exe")
const REMBG_PATH = "rembg"; // or full path to rembg.exe
const FPS = 24;


/* const FORMAT = {
  ext: ".webm",
  options: [
    "-c:v libvpx-vp9",
    "-pix_fmt yuva420p", // the "a" keeps transparency
    "-auto-alt-ref 0",
    "-crf 30",
    "-b:v 0",
    "-c:a libopus",
    "-b:a 128k",
  ],
};
 */
const FORMAT = {
  ext: ".mov",
  options: [
    "-c:v prores_ks",
    "-profile:v 4444",
    "-pix_fmt yuva444p10le",
    "-c:a pcm_s16le",
  ],
};

const run = (command) =>
  new Promise((resolve, reject) => {
    command.on("end", resolve).on("error", reject).run();
  });

// u2net_human_seg is for people.
//  Use "u2net" for products and objects.

const removeBackground = (inDir, outDir) =>
  new Promise((resolve, reject) => {
    const proc = spawn(
      REMBG_PATH,
      ["p", "-m", "u2net_human_seg", inDir, outDir],
      {
        stdio: "inherit",
      },
    );
    proc.on("error", reject);
    proc.on("close", (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`rembg exited with code ${code}`)),
    );
  });

async function videoBgTransparent(
  videoInputPath,
  videoOutputPath,
  videoType,
) {
  const files = await fs.readdir(videoInputPath);
  const videoFiles = files.filter(
    (file) => path.extname(file).toLowerCase() === videoType,
  );

  if (videoFiles.length === 0) {
    console.log("No video files found in the input directory.");
    return;
  }

  await fs.mkdir(videoOutputPath, { recursive: true });

  for (const file of videoFiles) {
    const input = path.join(videoInputPath, file);
    const output = path.join(
      videoOutputPath,
      path.parse(file).name + FORMAT.ext,
    );
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "rembg-"));
    const framesDir = path.join(tempDir, "frames");
    const cutDir = path.join(tempDir, "cut");

    try {
      await fs.mkdir(framesDir);
      await fs.mkdir(cutDir);

      console.log(`1/3 Extracting frames: ${file}`);
      await run(
        ffmpeg(input)
          .outputOptions([`-vf fps=${FPS}`])
          .output(path.join(framesDir, "%06d.png")),
      );

      console.log("2/3 Removing background (slow step)");
      await removeBackground(framesDir, cutDir);

      console.log("3/3 Building video");
      await run(
        ffmpeg()
          .input(path.join(cutDir, "%06d.png"))
          .inputOptions([`-framerate ${FPS}`])
          .input(input) // original file, for audio
          .outputOptions(["-map 0:v", "-map 1:a?", ...FORMAT.options])
          .output(output),
      );

      console.log(`✅ Saved: ${output}`);
    } catch (err) {
      console.error(`❌ Error converting ${file}:`, err.message);
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  }
}

export { videoBgTransparent };
