import ffmpeg from "fluent-ffmpeg";
import path from "path";
import fs from "fs/promises";

ffmpeg.setFfmpegPath("C:/ffmpeg/bin/ffmpeg.exe");

// Function to convert webm format to mp4 format at highest quality
async function convertWebmToMp4Format(videoInputPath, videoOutputPath) {
  try {
    const files = await fs.readdir(videoInputPath);

    const videoFiles = files.filter(
      (file) => path.extname(file).toLowerCase() === ".webm",
    );

    if (videoFiles.length === 0) {
      console.log("No .webm files found in the input directory.");
      return;
    }

    for (const file of videoFiles) {
      const inputFilePath = path.join(videoInputPath, file);
      const outputFileName = path.parse(file).name + ".mp4";
      const outputFilePath = path.join(videoOutputPath, outputFileName);

      await new Promise((resolve, reject) => {
        ffmpeg(inputFilePath)
          .outputOptions([
            "-c:v libx264", // H.264
            "-crf 18", // 0 = lossless, 18 = visually lossless
            "-preset slow",
            "-profile:v high",
            "-pix_fmt yuv420p",
            "-vf scale=trunc(iw/2)*2:trunc(ih/2)*2,fps=30",
            // Audio
            "-c:a aac",
            "-b:a 192k",
            "-ar 48000",
            "-movflags +faststart",
          ])
          .on("start", (commandLine) => {
            console.log("Spawned FFmpeg with command: " + commandLine);
          })
          .on("stderr", (stderrLine) => {
            console.log("FFmpeg log: " + stderrLine);
          })
          .on("end", () => {
            console.log(`✅ Conversion finished: ${file}`);
            resolve();
          })
          .on("error", (err) => {
            console.error(`❌ Error converting ${file}:`, err);
            reject(err);
          })
          .save(outputFilePath);
      });
    }
  } catch (err) {
    console.error("Failed to process videos:", err.message);
  }
}

export { convertWebmToMp4Format };
