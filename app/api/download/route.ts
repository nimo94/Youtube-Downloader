export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import cp from 'child_process';
import path from 'path';
import { promisify } from 'util';

const execFile = promisify(cp.execFile);

export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get('url');
  const itagStr = req.nextUrl.searchParams.get('itag');
  const sizeStr = req.nextUrl.searchParams.get('size');

  if (!url || !itagStr) {
    return new NextResponse('Invalid URL or Format', { status: 400 });
  }

  try {
    const ytDlpBin = path.join(process.cwd(), 'node_modules', 'youtube-dl-exec', 'bin', 'yt-dlp');
    const ffmpegBin = path.join(process.cwd(), 'node_modules', 'ffmpeg-static', 'ffmpeg');

    const homeDir = process.env.HOME || process.env.USERPROFILE || '';
    const denoPath = homeDir ? path.join(homeDir, '.deno', 'bin') : '';
    const ytEnv = {
      ...process.env,
      PATH: `${process.env.PATH || ''}${denoPath ? `:${denoPath}` : ''}`
    };

    // First fetch format info directly from yt-dlp
    const { stdout } = await execFile(ytDlpBin, ['--dump-json', '--no-warnings', url], { 
      maxBuffer: 1024 * 1024 * 20,
      env: ytEnv
    });
    const info = JSON.parse(stdout);
    
    // Find if the requested format has video or is audio-only
    const requestedFormat = info.formats.find((f: any) => f.format_id === itagStr);
    
    if (!requestedFormat) {
      return new NextResponse('Format not found', { status: 404 });
    }

    const title = info.title.replace(/[^a-zA-Z0-9\s]/g, '').trim();
    const isAudioOnly = requestedFormat.vcodec === 'none' && requestedFormat.acodec !== 'none';
    const ext = isAudioOnly ? 'mp3' : 'mp4';
    
    const sizeSuffix = sizeStr ? ` [~${sizeStr}]` : '';
    
    const headers = new Headers();
    headers.set('Content-Disposition', `attachment; filename="${title}${sizeSuffix}.${ext}"`);
    headers.set('Content-Type', isAudioOnly ? 'audio/mpeg' : 'video/mp4');

    let ffmpegArgs = [];
    let videoFormatId = '';
    let audioFormatId = '';

    if (isAudioOnly) {
      videoFormatId = requestedFormat.format_id;
      ffmpegArgs = [
        '-loglevel', 'error',
        '-i', 'pipe:3',
        '-f', 'mp3',
        'pipe:1'
      ];
    } else {
      const bestAudio = info.formats.find((f: any) => f.format_id === '251') || info.formats.find((f: any) => f.acodec !== 'none' && f.vcodec === 'none');
      videoFormatId = requestedFormat.format_id;
      audioFormatId = bestAudio ? bestAudio.format_id : requestedFormat.format_id;
      
      ffmpegArgs = [
        '-loglevel', 'error',
        '-i', 'pipe:3',
        '-i', 'pipe:4',
        '-map', '0:v:0',
        '-map', '1:a:0',
        '-c:v', 'copy',
        '-c:a', 'aac',
        '-strict', 'experimental',
        '-movflags', 'frag_keyframe+empty_moov+default_base_moof',
        '-f', 'mp4',
        'pipe:1'
      ];
    }

    const stdioConfig: any = ['ignore', 'pipe', 'pipe', 'pipe', 'pipe'];

    const ffmpegProcess = cp.spawn(ffmpegBin, ffmpegArgs, {
      stdio: stdioConfig
    });

    ffmpegProcess.stderr.on('data', (d) => {
      console.error('ffmpeg stream log:', d.toString());
    });

    // Instead of using Node.js fetch (which fails YouTube's PoToken TLS fingerprint check),
    // we spawn dedicated yt-dlp processes to stream the data to stdout flawlessly.
    const ytProcs: cp.ChildProcess[] = [];
    
    const spawnYtDlpStream = (formatId: string, fd: number) => {
      const proc = cp.spawn(ytDlpBin, [
        '-f', formatId,
        '--http-chunk-size', '10M',
        '-o', '-',
        '--no-warnings',
        url
      ], { env: ytEnv });
      ytProcs.push(proc);
      
      proc.stderr?.on('data', (d) => {
        const msg = d.toString();
        // Log errors but ignore routine progress spam to avoid clutter
        if (msg.toLowerCase().includes('error')) {
          console.error(`yt-dlp [${formatId}] ERROR:`, msg);
        }
      });
      
      proc.on('close', (code) => {
        console.log(`yt-dlp [${formatId}] exited with code ${code}`);
      });

      proc.stdout?.on('error', () => {});
      const dest = ffmpegProcess.stdio[fd];
      if (dest) {
        dest.on('error', () => {});
        proc.stdout?.pipe(dest as NodeJS.WritableStream);
      }
    };

    spawnYtDlpStream(videoFormatId, 3);
    if (!isAudioOnly && audioFormatId) {
      spawnYtDlpStream(audioFormatId, 4);
    }

    const webStream = new ReadableStream({
      start(controller) {
        let isClosed = false;
        
        const safeClose = () => {
          if (!isClosed) {
            isClosed = true;
            try { controller.close(); } catch(e) {}
          }
        };
        
        const safeError = (err: any) => {
          if (!isClosed) {
            isClosed = true;
            try { controller.error(err); } catch(e) {}
          }
        };

        ffmpegProcess.stdout.on('data', (chunk: any) => {
          if (!isClosed) {
            try { controller.enqueue(chunk); } catch(e) { safeError(e); }
          }
        });
        
        ffmpegProcess.stdout.on('end', safeClose);
        ffmpegProcess.stdout.on('error', safeError);
        ffmpegProcess.on('error', safeError);
        ffmpegProcess.on('close', safeClose);
      },
      cancel() {
        try { ffmpegProcess.kill(); } catch(e) {}
        ytProcs.forEach(proc => {
          try { proc.kill(); } catch(e) {}
        });
      }
    });

    return new NextResponse(webStream, { headers });

  } catch (error: any) {
    console.error('Download Error:', error);
    return new NextResponse('Internal Server Error: ' + error.message, { status: 500 });
  }
}
