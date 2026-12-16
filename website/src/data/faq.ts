export interface FaqItem {
  question: string;
  answer: string;
}

/** Shown on the home page and mirrored in the FAQPage structured data. */
export const HOME_FAQ: FaqItem[] = [
  {
    question: "Is Cali free?",
    answer:
      "Yes. Cali is free to download and use. It runs locally on your PC, is distributed through GitHub releases and updates itself silently in the background.",
  },
  {
    question: "Which game launchers and stores does Cali support?",
    answer:
      "Steam, Epic Games, Riot Games (VALORANT, League of Legends, TFT), Battle.net, Ubisoft Connect, EA App, GOG, Xbox / Microsoft Store, Rockstar Games Launcher, RecompLauncher and Prism Launcher. You can also add any local .exe game by hand.",
  },
  {
    question: "Does Cali work on Linux and macOS?",
    answer:
      "Yes. Cali runs on Windows 10/11, macOS and Linux (AppImage, .deb and .rpm). On Linux it finds Steam games (Proton included) and games installed with Heroic or Legendary; on macOS it supports Steam, Epic Games, RecompLauncher and Prism Launcher.",
  },
  {
    question: "How do Cali's automatic clips work?",
    answer:
      "Cali keeps the last seconds of gameplay in a GPU replay buffer. When you get a kill it waits a few seconds for the next one, then saves a single clip named after the best moment: Double, Triple, Quadra Kill or ACE. It reads the VALORANT kill feed, CS2 and Dota 2 Game State Integration and the League of Legends Live Client API.",
  },
  {
    question: "Can Cali replace a separate clipping or recording app?",
    answer:
      "For most players, yes. Cali includes Medal-style auto-clips and a hardware-encoded instant replay (NVENC, AMF or Quick Sync) that keeps frames on the graphics card, so recording costs very little CPU.",
  },
  {
    question: "Does Cali Boost really increase FPS?",
    answer:
      "Cali Boost removes what holds a game back: it assigns the dedicated GPU before launch, switches to a high-performance power plan, lowers the priority of background apps and keeps the game out of Windows efficiency mode. Everything is restored when you quit. It never touches anti-cheat, audio or voice chat.",
  },
  {
    question: "How much RAM does Cali use?",
    answer:
      "About 45 MB at idle. Cali is built with Tauri v2 and Rust and uses the system WebView instead of bundling a full Chromium browser like Electron launchers do.",
  },
  {
    question: "Is Cali an alternative to Playnite or GOG Galaxy?",
    answer:
      "Cali plays the same role of gathering every store into one library, and adds built-in auto-clips, GPU instant replay, Cali Boost, playtime stats with a monthly Wrapped and Discord Rich Presence.",
  },
];
