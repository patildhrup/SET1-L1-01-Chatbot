/**
 * MobileSidebarToggle - Hamburger menu button for mobile sidebar
 */

import { Menu, X } from 'lucide-react';

export default function MobileSidebarToggle({ isOpen, onToggle }) {
  return (
    <button
      onClick={onToggle}
      className="lg:hidden p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
      aria-label={isOpen ? 'Close sidebar' : 'Open sidebar'}
      aria-expanded={isOpen}
    >
      {isOpen ? <X className="w-6 h-6 text-gray-700 dark:text-gray-300" /> : <Menu className="w-6 h-6 text-gray-700 dark:text-gray-300" />}
    </button>
  );
}