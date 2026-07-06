import { NextResponse } from 'next/server';
import cp from 'child_process';
import path from 'path';
import { promisify } from 'util';

const execFile = promisify(cp.execFile);

export async function POST(req: Request) {
  try {
    const { url } = await req.json();

    if (!url) {
      return NextResponse.json({ error: 'Invalid YouTube URL' }, { status: 400 });
    }

    const ytDlpBin = path.join(process.cwd(), 'node_modules', 'youtube-dl-exec', 'bin', 'yt-dlp');

    const homeDir = process.env.HOME || process.env.USERPROFILE || '';
    const denoPath = homeDir ? path.join(homeDir, '.deno', 'bin') : '';
    const ytEnv = {
      ...process.env,
      PATH: `${process.env.PATH || ''}${denoPath ? `:${denoPath}` : ''}`
    };

    // Use execFile to get the JSON output from yt-dlp safely
    const { stdout } = await execFile(ytDlpBin, ['--dump-json', '--no-warnings', url], { 
      maxBuffer: 1024 * 1024 * 20,
      env: ytEnv
    });
    const info = JSON.parse(stdout);
    
    // Sort and filter video formats
    const videoFormats = info.formats
      .filter((f: any) => f.vcodec !== 'none')
      // Sort by resolution descending
      .sort((a: any, b: any) => (b.height || 0) - (a.height || 0))
      // Map to standard object
      .map((f: any) => ({
        itag: f.format_id,
        qualityLabel: f.format_note ? `${f.height}p (${f.format_note})` : `${f.height}p`,
        bitrate: f.tbr,
        mimeType: f.ext,
        hasVideo: f.vcodec !== 'none',
        hasAudio: f.acodec !== 'none',
        contentLength: f.filesize || f.filesize_approx,
        container: f.ext
      }));

    // Filter unique video qualities
    const uniqueVideoFormats = [];
    const seenQualities = new Set();
    
    for (const f of videoFormats) {
      if (f.qualityLabel && !seenQualities.has(f.qualityLabel)) {
        seenQualities.add(f.qualityLabel);
        uniqueVideoFormats.push(f);
      }
    }

    // Sort and filter audio formats
    const audioFormats = info.formats
      .filter((f: any) => f.vcodec === 'none' && f.acodec !== 'none')
      .sort((a: any, b: any) => (b.abr || 0) - (a.abr || 0))
      .map((f: any) => ({
        itag: f.format_id,
        qualityLabel: f.abr ? `${Math.round(f.abr)} kbps` : 'Audio',
        bitrate: f.abr,
        mimeType: f.ext,
        hasVideo: f.vcodec !== 'none',
        hasAudio: f.acodec !== 'none',
        contentLength: f.filesize || f.filesize_approx,
        container: f.ext
      }));

    return NextResponse.json({
      title: info.title,
      thumbnail: info.thumbnail,
      author: info.uploader,
      duration: `${Math.floor(info.duration / 60)}:${(info.duration % 60).toString().padStart(2, '0')}`,
      formats: {
        video: uniqueVideoFormats,
        audio: audioFormats.slice(0, 3) // Top 3 audio formats
      }
    });
  } catch (error: any) {
    console.error('Info fetching error:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch info' }, { status: 500 });
  }
}
