export default function Logo({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true" style={{ flex: "none" }}>
      <rect width="512" height="512" rx="104" fill="#14213D" />
      <circle cx="256" cy="256" r="196" fill="none" stroke="#E8C468" strokeWidth="7"/>
<circle cx="256" cy="256" r="178" fill="none" stroke="#E8C468" strokeWidth="3" strokeDasharray="3 11" strokeLinecap="round"/>
<g fill="#F5E3B0" stroke="#E8C468" strokeWidth="3" strokeLinejoin="round">
<path d="M222 334 L250 344 L304 100 Z"/>
<path d="M290 334 L262 344 L208 100 Z"/>
</g>
<g fill="none" stroke="#E8C468" strokeWidth="15" strokeLinecap="round">
<circle cx="204" cy="384" r="36"/>
<circle cx="308" cy="384" r="36"/>
<path d="M222 340 L212 350M290 340 L300 350"/>
</g>
<circle cx="256" cy="246" r="11" fill="#1B2A4A" stroke="#E8C468" strokeWidth="5"/>
    </svg>
  );
}
