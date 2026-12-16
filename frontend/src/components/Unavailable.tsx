export function Unavailable() {
  return (
    <main className="center">
      <h2>Cannot reach the restaurant</h2>
      <p>Check the API and database, then try again.</p>
      <a href="/staff">Try again</a>
    </main>
  );
}
