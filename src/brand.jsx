export function BrandText({creator=false}) {
  return <span className="brand-copy"><span>Shared Christmas Tree</span>{creator&&<small>改编自 wdaaaa 的 Aurora Noël</small>}</span>
}
