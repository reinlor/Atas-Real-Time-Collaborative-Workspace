import { memo } from 'react';

function Footer() {
  return (
    <footer className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-divider px-4 py-3 text-xs text-accent-color sm:px-6">
      <span>&copy; 2026 Rehneil Lor. All rights reserved.</span>
      <span className="font-mono">atas v2.0.0</span>
    </footer>
  );
}

export default memo(Footer);
