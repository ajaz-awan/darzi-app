/* eslint-disable @next/next/no-img-element */
/** NAQSH emblem. `full` = emblem with the word (lock screen); default = the N-and-needle mark for the header. */
export default function Logo({ size = 44, full = false }: { size?: number; full?: boolean }) {
  return full ? (
    <img src="/naqsh-logo.png" alt="NAQSH" width={size} style={{ width: size, height: "auto", flex: "none", mixBlendMode: "screen" }} />
  ) : (
    // screen blend: the picture's black background melts into the black header
    <img src="/naqsh-mark.png" alt="NAQSH" height={size} style={{ height: size, width: "auto", flex: "none", mixBlendMode: "screen" }} />
  );
}
