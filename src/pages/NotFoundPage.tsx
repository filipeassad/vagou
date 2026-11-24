import { Link } from 'react-router';
import { Kicker } from '../components/Kicker.tsx';

export function NotFoundPage() {
  return (
    <>
      <Kicker>Página não encontrada</Kicker>
      <h1>Esse endereço não existe</h1>
      <p style={{ marginTop: 12 }}>
        Confira o link ou <Link to="/">volte para o início</Link>.
      </p>
    </>
  );
}
