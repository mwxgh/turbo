import Image from 'next/image'

/** Product name with its mark: two chevrons, the "turbo" push forward. */
export function Wordmark() {
  return (
    <span
      className="flex shrink-0 items-center gap-2 text-base font-medium
        whitespace-nowrap"
    >
      <Image src="/logo.png" alt="" width={28} height={28} loading="eager" />
      Turbo Dev
    </span>
  )
}
