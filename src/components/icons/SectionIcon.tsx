import type { SVGProps } from 'react'

/**
 * Phosphor has no section plane, so this one follows its bold style: a 256 grid and 24-unit
 * rounded strokes. A cutting plane and the direction it moves in.
 */
export function SectionIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth={24}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M36 92l84-52v124l-84 52Z" />
      <path d="M160 128h64" />
      <path d="M192 92l36 36-36 36" />
    </svg>
  )
}
