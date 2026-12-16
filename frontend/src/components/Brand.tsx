export function Brand() {
  return (
    <div className="brand">
      <svg width="38" height="38" viewBox="0 0 40 40" fill="currentColor" aria-hidden="true">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <ellipse key={a} cx="20" cy="10" rx="4.2" ry="9" transform={'rotate(' + a + ' 20 20)'} />
        ))}
      </svg>
      Saffron
    </div>
  );
}
