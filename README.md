# FluidYT — Premium YouTube Downloader

<div align="center">

![Next.js](https://img.shields.io/badge/Next.js-16.2-black?style=for-the-badge&logo=next.js&logoColor=white)
![React](https://img.shields.io/badge/React-19.2-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![FFmpeg](https://img.shields.io/badge/FFmpeg-Static-007808?style=for-the-badge&logo=ffmpeg&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-purple?style=for-the-badge)

<p align="center">
  <strong>A state-of-the-art, high-performance YouTube video and audio downloader built with Next.js, yt-dlp, and FFmpeg.</strong>
</p>

</div>

---

## 🌟 Overview

**FluidYT** is a sleek, modern web application designed for downloading YouTube videos in ultra-high resolution (up to **4K 60fps**) and extracting crystal-clear audio tracks (**MP3/AAC**). 

Unlike standard web downloaders that limit resolutions to 720p or suffer from slow server-side conversions and TLS fingerprinting blocks, FluidYT leverages native process streaming: it fetches separate high-definition video and audio streams simultaneously and merges them **on-the-fly in memory** using embedded FFmpeg, streaming the finalized file directly to your browser with zero disk buffering.

---

## ✨ Key Features

- **🎨 Premium Glassmorphic UI**: Beautiful dark-mode aesthetic featuring subtle radial gradients, micro-animations, and responsive layout design.
- **🎥 Ultra-HD Video Downloading**: Support for 4K (2160p), 2k (1440p), 1080p, and 720p downloads.
- **⚡ Real-Time Stream Merging**: Uses multi-input FFmpeg pipes (`pipe:3` and `pipe:4`) to multiplex video (`c:v copy`) and audio (`c:a aac`) in real-time without saving temporary files to disk.
- **🎵 Dedicated Audio Extraction**: Switch seamlessly to the Audio tab to grab top-bitrate audio streams directly.
- **🛡️ TLS & PoToken Bypass Resistant**: Spawns optimized `yt-dlp` child processes rather than standard Node.js HTTP clients, circumventing YouTube's aggressive Proof-of-Origin (PoToken) and TLS fingerprint throttling.
- **🔒 Privacy First & Complete Control**: Completely self-hosted with no external databases, tracking scripts, or third-party API keys required.

---

## 🏗️ Architecture & How It Works

```mermaid
graph TD
    A[Client Browser] -->|1. Paste YouTube URL| B[/api/info Route/]
    B -->|2. --dump-json| C[yt-dlp Process]
    C -->|3. Return Formats & Meta| B
    B -->|4. Display Formats| A
    A -->|5. Request Download id/itag| D[/api/download Route/]
    D -->|6. Stream Video Pipe| E[yt-dlp Video Child Process]
    D -->|7. Stream Audio Pipe| F[yt-dlp Audio Child Process]
    E -->|pipe:3| G[FFmpeg Multi-Input Muxer]
    F -->|pipe:4| G
    G -->|stdout Web ReadableStream| A
```

1. **Format Scanning (`/api/info`)**: The application queries `yt-dlp` to extract comprehensive video metadata and sorts formats by vertical resolution and bitrate.
2. **Dynamic Stream Routing (`/api/download`)**: When a format is selected, the backend evaluates if stream multiplexing is required:
   - For **Audio Only**, the stream is directly processed into an MP3 container.
   - For **High-Res Video (1080p+)**, YouTube separates video and audio tracks. FluidYT spawns two concurrent download streams and feeds them directly into FFmpeg's file descriptors.
3. **Zero-Buffer Output**: FFmpeg packages the streams into a fragmented MP4 container (`-movflags frag_keyframe+empty_moov+default_base_moof`) and streams it instantly to the user's download dialog.

---

## 🛠️ Technology Stack

| Component | Technology | Description |
| :--- | :--- | :--- |
| **Frontend Framework** | **Next.js 16 (App Router)** | Modern server-rendered and client-hydrated React architecture. |
| **UI Library** | **React 19** | Latest React features with custom hooks and responsive state management. |
| **Styling** | **Vanilla CSS (Tokens & Glassmorphism)** | Custom-designed design system using CSS variables and backdrop filters. |
| **Icons** | **Lucide React** | Clean, consistent SVG icons for tabs, status indicators, and actions. |
| **Extractor Engine** | **youtube-dl-exec (`yt-dlp`)** | Robust, regularly updated media extractor wrapper for Node.js. |
| **Media Processor** | **ffmpeg-static / fluent-ffmpeg** | Self-contained FFmpeg binaries for cross-platform stream multiplexing. |

---

## 🚀 Getting Started

### Prerequisites

Ensure you have the following installed on your system:
- **Node.js** (v18.0.0 or higher recommended)
- **npm**, **yarn**, **pnpm**, or **bun**
- *(Optional)* **Deno** or **Python 3** — Recommended for enhanced YouTube JavaScript signature decryption. FluidYT automatically detects standard runtime paths.

### 1. Clone the Repository

```bash
git clone https://github.com/yourusername/fluidyt-downloader.git
cd fluidyt-downloader
```

### 2. Install Dependencies

```bash
npm install
# or
pnpm install
```

### 3. Run the Development Server

```bash
npm run dev
# or
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the application in action.

---

## ⚙️ Configuration & Environment Variables

FluidYT runs out of the box without complex configuration. However, you can customize environment variables if needed by creating a `.env.local` file in the project root:

```env
# Optional: Specify custom path if Deno or custom Python environment is located in a non-standard directory
# DENO_PATH=/path/to/custom/deno/bin

# Optional: Next.js telemetry disable
NEXT_TELEMETRY_DISABLED=1
```

---

## 📖 Usage Guide

1. **Copy Link**: Find any video on YouTube and copy its URL from the browser address bar.
2. **Paste & Scan**: Paste the link into the FluidYT search bar and click **Scan**.
3. **Select Format**:
   - Choose the **Video** tab for MP4 downloads (including 4K, 2K, and 1080p options with audio automatically merged).
   - Choose the **Audio** tab for high-bitrate MP3 audio extraction.
4. **Download**: Click the **Download** button next to your desired quality. Your browser will immediately begin saving the file.

---

## 🔒 Security & Privacy

- **No Sensitive Data Stored**: This application does not collect user IP addresses, download histories, or personal identification.
- **No Hardcoded Credentials**: The codebase is completely sanitized of local system paths, API keys, and proprietary tokens.
- **Safe Execution**: All child processes (`yt-dlp` and `ffmpeg`) are spawned using safe argument arrays (`execFile` and `spawn`) to prevent command injection vulnerabilities.

---

## 📝 License & Disclaimer

### License
This project is licensed under the **MIT License**. Feel free to use, modify, and distribute for personal or commercial projects.

### Disclaimer
This application is intended for **personal and educational use only**. Downloading copyrighted material from YouTube without permission may violate YouTube's Terms of Service and local copyright laws. The developers assume no liability for misuse of this software.
