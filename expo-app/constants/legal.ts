export const NOTICES = {
  operatorCompatibility:
    'Do not assume metro gate compatibility until CMRL authorizes and validates it. This app reproduces your scanned QR data locally and does not validate or create travel entitlements.',
  retainPhysicalTicket:
    'Keep your original physical ticket until your journey is complete.',
  verificationDisclaimer:
    'Round-trip verification confirms the regenerated QR decodes to the exact same bytes and payload as scanned. It does not guarantee ticket validity, balance, expiry, or CMRL gate acceptance.',
} as const;

export const PRIVACY_POLICY = {
  title: 'Privacy Policy',
  updated: 'Effective December 2026',
  sections: [
    {
      heading: 'Local-Only Storage',
      body: 'All scanned QR codes, ticket labels, timestamps, and app preferences are stored exclusively on your device using a local SQLite database. Nothing is uploaded to any server or cloud service.',
    },
    {
      heading: 'No Network or Tracking',
      body: 'ReQR works completely offline. The app contains no analytics, no advertising SDKs, no user accounts, and no external API calls.',
    },
    {
      heading: 'Camera & Photo Library',
      body: 'Camera access is used solely in real time to detect QR codes. Gallery images you select are processed locally on your device solely to read a QR code and are never copied or transmitted.',
    },
    {
      heading: 'Data Deletion',
      body: 'You can delete individual tickets at any time from My Tickets or permanently erase all saved tickets from Settings. Uninstalling the app also deletes all local data.',
    },
  ],
} as const;

export const ABOUT_INFO = {
  title: 'About ReQR',
  summary:
    'ReQR helps commuters avoid slow queues caused by folded, creased, or damaged paper metro QR tickets. Scan your own ticket once, verify the reproduced QR matches the original payload exactly, and present a sharp high-contrast digital copy at the gate.',
  highlights: [
    'Verbatim payload preservation with round-trip verification',
    '100% offline — works without mobile data inside metro stations',
    'Local SQLite storage with duplicate detection',
    'High-contrast full-screen mode with automatic brightness & keep-awake',
    'No ads, no sign-in, no external servers',
  ],
  disclaimer:
    'ReQR reproduces existing QR data only. Always keep your original physical ticket with you, and note that gate compatibility depends on the ticket operator.',
} as const;
