import Link from "next/link";

export default function HomePage() {
  return (
    <main>
      <h1>Circuvert</h1>
      {/* TODO: UI */}
      <ul>
        <li>
          <Link href="/login">Connexion</Link>
        </li>
        <li>
          <Link href="/register">Inscription</Link>
        </li>
      </ul>
    </main>
  );
}
