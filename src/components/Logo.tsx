export function Logo({ size = 52 }: { size?: number }) {
  return (
    <svg width={size} height={(size * 76) / 104} viewBox="0 0 104 76" aria-hidden="true">
      <path d="M36 18H54L73 62 65 76Z" fill="url(#lgA)" />
      <path d="M0 0H22L46 56 38 76Z" fill="url(#lgA)" />
      <path d="M38 76 28 56 46 18H64Z" fill="url(#lgB)" />
      <path d="M65 76 56 56 82 0H104Z" fill="url(#lgB)" />
    </svg>
  )
}
export const Name = () => <><span>Wine</span><span className="wood">Wood</span></>
