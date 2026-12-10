export function Loader({ label = "Loading your finances" }: { label?: string }) {
  return <main className="loader" role="status" aria-live="polite" aria-busy="true">
    <div className="loader-aura" aria-hidden="true"><i/><i/></div>
    <div className="loader-plate" aria-hidden="true"><img src={`${import.meta.env.BASE_URL}app-icon.svg`} alt="" width={64} height={64}/></div>
    <span className="loader-spinner" aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <i key={i}/>)}</span>
    <p className="loader-label">{label}</p>
  </main>;
}
