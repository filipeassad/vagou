import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { Link, type LoaderFunction } from 'react-router';
import type { Session } from '../../api/session.ts';
import { Button } from '../../components/Button.tsx';
import { Kicker } from '../../components/Kicker.tsx';
import { useCondo } from '../../layouts/CondoLayout.tsx';
import { requireManager } from '../../lib/me.ts';
import styles from './QrPosterPage.module.css';
import pages from '../pages.module.css';

export function qrPosterLoader(session: Session): LoaderFunction {
  return async ({ request: req, params }) => {
    await requireManager(session, req, params.cid);
    return null;
  };
}

/** Link do QR Code: `<origem do web>/c/<public_code>` (W9; código vem de `/v1/me`, T24). */
export function signupUrl(publicCode: string, origin = globalThis.location.origin) {
  return `${origin}/c/${publicCode}`;
}

/**
 * Cartaz para imprimir e colar no elevador ou no mural (req. 6). O QR Code é gerado no
 * próprio navegador: o link não passa por nenhum serviço de terceiros.
 */
export function QrPosterPage() {
  const { membership } = useCondo();
  const url = signupUrl(membership.condominium.public_code);
  const [svg, setSvg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void QRCode.toString(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' }).then(
      (markup) => {
        if (active) setSvg(markup);
      },
    );
    return () => {
      active = false;
    };
  }, [url]);

  return (
    <div className={pages.stack}>
      <div className={styles.noPrint}>
        <Kicker>QR Code</Kicker>
        <h1>Cartaz do condomínio</h1>
        <p className={pages.lead}>
          Quem ler o QR Code faz o cadastro já ligado a este condomínio, e você aprova na aba
          Moradores. Imprima e cole no elevador ou no mural.
        </p>
      </div>

      <section className={styles.poster} aria-label="Cartaz">
        <div className={styles.stripe} aria-hidden="true" />
        <p className={styles.brand}>Vagou</p>
        <h2 className={styles.title}>Vagas de garagem entre vizinhos</h2>
        <p className={styles.condo}>{membership.condominium.name}</p>
        <div
          className={styles.qr}
          role="img"
          aria-label={`QR Code para ${url}`}
          data-url={url}
          // SVG gerado pela biblioteca a partir do nosso próprio link.
          dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
        />
        <p className={styles.steps}>
          Aponte a câmera do celular, crie a sua conta e aguarde a aprovação do síndico. Só
          moradores do condomínio.
        </p>
        <p className={styles.url}>{url.replace(/^https?:\/\//, '')}</p>
      </section>

      <div className={`${pages.stack} ${styles.noPrint}`}>
        <Button onClick={() => window.print()}>Imprimir cartaz</Button>
        <Link to="../condominio" relative="path" className={pages.buttonLinkSecondary}>
          Voltar
        </Link>
      </div>
    </div>
  );
}
