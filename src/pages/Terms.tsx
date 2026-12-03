import { Link } from 'react-router';
import { LegalPage, LINK, List, MailLink, Section } from '../components/domain/LegalPage';

/** Public, linked from the login and from Google's consent screen. Keep it true to what the app
 *  does: change it together with the features it describes. */
export function Terms() {
  return (
    <LegalPage title="Termos de Uso" updated="3 de dezembro de 2026">
      <p>
        Estes termos valem para quem usa o Notinha (notinhapp.com.br). Ao entrar no app, você
        concorda com eles e com a{' '}
        <Link to="/privacidade" className={LINK}>
          Política de Privacidade
        </Link>
        , que explica como seus dados são tratados.
      </p>

      <Section title="O que é o Notinha">
        <p>
          O Notinha lê fotos de notas fiscais de compras (NFC-e) e organiza as compras: itens,
          preços, gastos por categoria, histórico de preços de cada produto e a Lista Inteligente,
          que sugere o que comprar com base no seu histórico. O app é desenvolvido e mantido por
          Thiago Friedrich Cunha.
        </p>
      </Section>

      <Section title="Sua conta">
        <List>
          <li>Você entra com uma conta Google com e-mail verificado.</li>
          <li>
            Você é responsável pelo acesso à sua conta Google e pelo que é feito no Notinha com ela.
          </li>
          <li>Suas compras só ficam visíveis para você.</li>
        </List>
      </Section>

      <Section title="Como usar">
        <List>
          <li>
            Envie apenas fotos de notas fiscais das suas próprias compras, ou de compras que você
            tem o direito de registrar.
          </li>
          <li>
            Não use o app para enviar conteúdo ilegal, de terceiros sem autorização ou que não seja
            nota fiscal.
          </li>
          <li>
            Não tente acessar dados de outros usuários, sobrecarregar o serviço ou contornar suas
            proteções.
          </li>
        </List>
      </Section>

      <Section title="Leitura por inteligência artificial">
        <p>
          A nota é lida por inteligência artificial, que pode errar ou deixar de ler alguma
          informação. Quando a leitura não é confiável, o app pede que você revise a compra. Você
          pode corrigir itens, preços e totais a qualquer momento. Confira os dados antes de usá-los
          para decisões importantes: o Notinha organiza suas compras, mas não substitui a nota
          fiscal original nem serve como comprovante.
        </p>
      </Section>

      <Section title="Preços e sugestões">
        <p>
          Comparações de preço e sugestões da Lista Inteligente são calculadas a partir das notas
          que você enviou. Elas são estimativas e podem não refletir os preços atuais das lojas.
          Logotipos e nomes de lojas e marcas pertencem aos seus donos e são mostrados apenas para
          identificar onde e o que você comprou.
        </p>
      </Section>

      <Section title="Disponibilidade">
        <p>
          Trabalhamos para manter o Notinha funcionando bem, mas ele pode ficar fora do ar, mudar ou
          ter funções retiradas. Podemos suspender contas que violem estes termos.
        </p>
      </Section>

      <Section title="Encerrar o uso">
        <p>
          Você pode parar de usar o Notinha quando quiser. Para apagar sua conta e todos os dados
          dela, escreva para <MailLink />.
        </p>
      </Section>

      <Section title="Responsabilidade">
        <p>
          Respondemos pelo serviço nos limites da lei. Não respondemos por decisões tomadas com base
          em dados lidos incorretamente que você não revisou, nem por falhas causadas por serviços
          de terceiros, como o login do Google. Nada nestes termos limita seus direitos como
          consumidor.
        </p>
      </Section>

      <Section title="Lei aplicável">
        <p>
          Estes termos seguem as leis do Brasil, incluindo o Código de Defesa do Consumidor e a
          LGPD. Fica eleito o foro do seu domicílio para resolver qualquer conflito.
        </p>
      </Section>

      <Section title="Mudanças e contato">
        <p>
          Se mudarmos estes termos, atualizaremos esta página e a data no topo. Dúvidas? Escreva
          para <MailLink />.
        </p>
      </Section>
    </LegalPage>
  );
}
