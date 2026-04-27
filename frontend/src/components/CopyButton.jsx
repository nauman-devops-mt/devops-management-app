import { useState } from 'react'
import { Copy, Check } from 'lucide-react'

const CLEAR_DELAY_MS = 30_000

export default function CopyButton({ getValue, className = '' }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    const value = typeof getValue === 'function' ? await getValue() : getValue
    if (!value) return
    await navigator.clipboard.writeText(value)
    setCopied(true)
    setTimeout(() => {
      navigator.clipboard.writeText('').catch(() => {})
      setCopied(false)
    }, CLEAR_DELAY_MS)
  }

  return (
    <button
      onClick={handleCopy}
      title={copied ? 'Copied! Clipboard clears in 30s' : 'Copy'}
      className={`p-1.5 rounded transition-colors ${copied ? 'text-green-400' : 'text-gray-400 hover:text-gray-100'} ${className}`}
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
    </button>
  )
}
