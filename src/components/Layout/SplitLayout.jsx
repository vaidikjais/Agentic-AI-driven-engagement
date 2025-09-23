import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Menu, X } from "lucide-react";

/**
 * Reusable two-column layout that stacks on mobile
 * @param {Object} props - Component props
 * @param {React.ReactNode} props.left - Left column content
 * @param {React.ReactNode} props.right - Right column content
 * @param {string} props.leftTitle - Title for left column
 * @param {string} props.rightTitle - Title for right column
 */
export default function SplitLayout({ left, right, leftTitle, rightTitle }) {
  const [showRightPanel, setShowRightPanel] = useState(false);

  return (
    <div className="flex h-screen bg-tvs-dark">
      {/* Left Column - Chat */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <div className="md:hidden flex items-center justify-between p-4 border-b border-gray-700">
          <h1 className="text-lg font-semibold text-tvs-main">{leftTitle}</h1>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowRightPanel(!showRightPanel)}
            className="text-tvs-muted hover:text-tvs-main"
          >
            {showRightPanel ? <X size={20} /> : <Menu size={20} />}
          </Button>
        </div>

        {/* Left Content */}
        <div className="flex-1 overflow-hidden">{left}</div>
      </div>

      {/* Right Column - Process Timeline */}
      <div
        className={`
        ${showRightPanel ? "flex" : "hidden"} 
        md:flex 
        w-full md:w-96 
        flex-col 
        border-l border-gray-700 
        bg-tvs-card
      `}
      >
        {/* Desktop Header */}
        <div className="hidden md:flex items-center justify-between p-4 border-b border-gray-700">
          <h2 className="text-lg font-semibold text-tvs-main">{rightTitle}</h2>
        </div>

        {/* Right Content */}
        <div className="flex-1 overflow-hidden">{right}</div>
      </div>
    </div>
  );
}
