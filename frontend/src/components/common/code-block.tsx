"use client"

import { cn } from "@/lib"
import { CopyButton } from "./copy-button"

type CodeBlockProps = {
  value: string
  label?: string
  className?: string
  maxHeight?: string
}

export const CodeBlock = ({ value, label = "Copy", className, maxHeight }: CodeBlockProps) => (
  <div className={cn("relative", className)}>
    <div className="absolute right-2 top-2 z-10">
      <CopyButton value={value} label={label} size="xs" variant="secondary" />
    </div>
    <pre
      className="framer-code overflow-auto whitespace-pre-wrap break-all"
      style={maxHeight ? { maxHeight } : undefined}
    >
      {value}
    </pre>
  </div>
)
