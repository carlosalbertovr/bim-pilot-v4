import { CheckIcon, CopyIcon, XIcon } from '@phosphor-icons/react'
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { useMessages } from '@/features/preferences/messages'
import { Button } from './ui/button'

interface Props extends Omit<ComponentProps<typeof Button>, 'children' | 'onClick'> {
  /** A function is called on each copy. */
  text: string | (() => string)
  icon?: ReactNode
  /** Turns into the result for a moment. */
  children?: ReactNode
  labelClassName?: string
}

export function CopyButton({ text, icon = <CopyIcon />, children, labelClassName, ...props }: Props) {
  const t = useMessages()
  const [result, setResult] = useState<'copied' | 'copyError' | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  async function copy() {
    let next: typeof result = 'copied'
    try {
      await navigator.clipboard.writeText(typeof text === 'string' ? text : text())
    } catch (error) {
      console.warn(error)
      next = 'copyError'
    }
    setResult(next)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setResult(null), 1500)
  }

  return (
    <Button onClick={copy} {...props}>
      {result === 'copied' ? <CheckIcon /> : result === 'copyError' ? <XIcon /> : icon}
      {children && <span className={labelClassName}>{labelClassName && result ? t[result] : children}</span>}
      <span role="status" className="sr-only">{result && t[result]}</span>
    </Button>
  )
}
