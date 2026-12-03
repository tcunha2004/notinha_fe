import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { IconButton } from '../components/ui/IconButton';
import { TopBar } from '../components/ui/TopBar';

const EMAIL = 'notinhawebapp@gmail.com';
const LINK = 'font-semibold text-marca-texto underline';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="texto-titulo-3">{title}</h2>
      {children}
    </section>
  );
}

function List({ children }: { children: ReactNode }) {
  return (
    <ul className="flex list-disc flex-col gap-2 pl-5 marker:text-texto-secundario">{children}</ul>
  );
}

/** Public: Google's OAuth consent screen links here. Every practice below is what the code does
 *  (front and API): change this page together with any change in what the app collects, keeps or
 *  sends out. */
export function Privacy() {
  const mail = (
    <a href={`mailto:${EMAIL}`} className={LINK}>
      {EMAIL}
    </a>
  );
  return (
    <main className="page-container min-h-dvh pt-[max(12px,env(safe-area-inset-top))] pb-[max(34px,env(safe-area-inset-bottom))]">
      <TopBar leading={<IconButton to="/" icon={ChevronLeft} label="Voltar" />} />
      <article className="flex flex-col gap-8 px-5 pt-4 texto-corpo">
        <header className="flex flex-col gap-2">
          <h1 className="texto-titulo-1">Política de Privacidade</h1>
          <p className="texto-legenda text-texto-secundario">
            Última atualização: 3 de dezembro de 2026
          </p>
        </header>

        <p>
          O Notinha (notinhapp.com.br) lê a foto da sua nota fiscal e organiza suas compras de
          mercado. Esta política explica, em linguagem simples, quais dados o app usa, para quê, com
          quem eles são compartilhados e como você pode pedir que sejam apagados, conforme a Lei
          Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018).
        </p>

        <Section title="Quem é o responsável">
          <p>
            O responsável (controlador) pelos seus dados é Thiago Friedrich Cunha, desenvolvedor do
            Notinha. Para qualquer assunto de privacidade, escreva para {mail}.
          </p>
        </Section>

        <Section title="Dados que recebemos da sua conta Google">
          <p>
            Você entra no Notinha com o botão &ldquo;Fazer login com o Google&rdquo;. O Google nos
            envia apenas:
          </p>
          <List>
            <li>o identificador da sua conta Google;</li>
            <li>seu endereço de e-mail (só aceitamos e-mails verificados pelo Google);</li>
            <li>seu nome;</li>
            <li>o endereço da sua foto de perfil.</li>
          </List>
          <p>
            Não recebemos sua senha e não pedimos acesso ao Gmail, ao Drive, aos seus contatos nem a
            qualquer outro serviço do Google. Usamos esses dados só para criar sua conta, manter
            você conectado e mostrar seu nome e sua foto no app. Eles são atualizados a cada novo
            login.
          </p>
          <p>
            O uso que o Notinha faz das informações recebidas das APIs do Google segue a{' '}
            <a
              href="https://developers.google.com/terms/api-services-user-data-policy"
              target="_blank"
              rel="noreferrer"
              className={LINK}
            >
              Política de Dados do Usuário dos Serviços de API do Google
            </a>
            , incluindo os requisitos de Uso Limitado. Não vendemos esses dados, não os usamos para
            publicidade e não os usamos para treinar modelos de inteligência artificial.
          </p>
        </Section>

        <Section title="Dados das suas compras">
          <List>
            <li>
              <strong>Fotos das notas fiscais</strong> que você envia. A foto é guardada como você a
              enviou, então contém tudo o que está impresso nela (por exemplo, o CPF, se você pediu
              CPF na nota). O app não extrai nem guarda o CPF em separado.
            </li>
            <li>
              <strong>O que é lido da nota:</strong> loja (nome, CNPJ e endereço), data e hora,
              itens (descrição, código, quantidade, preço, desconto e categoria), total e forma de
              pagamento.
            </li>
            <li>
              <strong>O que você faz no app:</strong> correções em itens e totais, itens adicionados
              à mão e os itens que você marca na Lista Inteligente.
            </li>
          </List>
        </Section>

        <Section title="Como usamos esses dados">
          <List>
            <li>ler a nota e montar o registro da compra;</li>
            <li>mostrar seu histórico, gastos por categoria e preços de cada produto;</li>
            <li>
              gerar a Lista Inteligente, uma análise diária do seu histórico que sugere o que
              comprar e onde costuma sair mais barato;
            </li>
            <li>mostrar logotipos de lojas e marcas;</li>
            <li>manter o app seguro e funcionando, inclusive investigar erros.</li>
          </List>
          <p>
            Não usamos seus dados para publicidade, não traçamos perfis para terceiros e não
            vendemos dados.
          </p>
        </Section>

        <Section title="Com quem compartilhamos">
          <p>
            Só com os serviços que fazem o Notinha funcionar, e apenas o necessário para cada
            tarefa:
          </p>
          <List>
            <li>
              <strong>Amazon Web Services (AWS):</strong> hospeda o app, guarda as fotos das notas
              e, pelo Amazon Bedrock, roda a inteligência artificial (modelos Claude, da Anthropic)
              que lê a foto da nota e organiza os nomes dos produtos.
            </li>
            <li>
              <strong>Neon:</strong> hospeda o banco de dados com sua conta e suas compras.
            </li>
            <li>
              <strong>Tavily:</strong> busca na web informações de produtos e logotipos. Recebe só
              códigos de barras e nomes de lojas e marcas, nunca dados seus.
            </li>
            <li>
              <strong>BrasilAPI:</strong> recebe o CNPJ da loja (um dado público da empresa) para
              descobrir o nome fantasia dela.
            </li>
            <li>
              <strong>Google:</strong> faz o login. Na tela de entrada, o botão é carregado
              diretamente do Google, que trata esses dados conforme a política de privacidade dele.
            </li>
          </List>
          <p>
            Fora isso, só compartilhamos dados se a lei ou uma ordem judicial exigir. Códigos de
            barras e marcas lidos das notas podem formar um catálogo de produtos usado por todos os
            usuários, sem nenhuma ligação com você ou com suas compras.
          </p>
        </Section>

        <Section title="Onde os dados ficam">
          <p>
            O servidor, o banco de dados e as fotos ficam na região de São Paulo. A leitura por
            inteligência artificial e alguns dos serviços acima podem processar dados fora do
            Brasil. Essa transferência internacional é necessária para prestar o serviço (LGPD, art.
            33).
          </p>
        </Section>

        <Section title="Segurança">
          <List>
            <li>toda a comunicação usa conexão criptografada (HTTPS);</li>
            <li>cada usuário só tem acesso às próprias compras e fotos;</li>
            <li>
              as fotos ficam num armazenamento privado e só abrem por links temporários, válidos por
              5 minutos;
            </li>
            <li>
              sua sessão usa um cookie protegido, inacessível a scripts da página, que expira em 7
              dias.
            </li>
          </List>
        </Section>

        <Section title="No seu aparelho">
          <p>
            Para abrir mais rápido e funcionar sem internet no mercado, o app guarda no seu
            navegador seu nome, e-mail e foto, uma cópia da Lista Inteligente, sua escolha de tema e
            os arquivos do próprio app. Seus dados de conta e a lista saem do aparelho quando você
            toca em Sair; tudo sai quando você limpa os dados do navegador. O Notinha não usa
            cookies de publicidade nem ferramentas de análise de terceiros.
          </p>
        </Section>

        <Section title="Por quanto tempo guardamos e como apagar">
          <List>
            <li>Seus dados ficam guardados enquanto sua conta existir.</li>
            <li>
              Ao excluir uma compra no app, apagamos a compra, os itens dela e a foto da nota.
            </li>
            <li>Ao tocar em Sair, sua sessão é encerrada no servidor.</li>
            <li>
              Para apagar sua conta e todos os dados dela, escreva para {mail} a partir do e-mail da
              sua conta.
            </li>
            <li>
              Você também pode remover o acesso do Notinha à sua conta Google em{' '}
              <a
                href="https://myaccount.google.com/connections"
                target="_blank"
                rel="noreferrer"
                className={LINK}
              >
                myaccount.google.com/connections
              </a>
              .
            </li>
          </List>
        </Section>

        <Section title="Bases legais">
          <p>
            Tratamos seus dados para prestar o serviço que você pediu ao criar a conta (execução de
            contrato, art. 7º, V, da LGPD) e, no caso de segurança e registros de erro, por legítimo
            interesse em manter o app funcionando (art. 7º, IX).
          </p>
        </Section>

        <Section title="Seus direitos">
          <p>Pela LGPD (art. 18), você pode, a qualquer momento:</p>
          <List>
            <li>confirmar se tratamos seus dados e acessá-los;</li>
            <li>corrigir dados incompletos ou errados;</li>
            <li>pedir anonimização, bloqueio ou eliminação de dados;</li>
            <li>pedir a portabilidade dos seus dados;</li>
            <li>saber com quem compartilhamos seus dados;</li>
            <li>revogar seu consentimento, quando ele for a base do tratamento.</li>
          </List>
          <p>
            Faça seu pedido por {mail}. Se não ficar satisfeito com a resposta, você pode reclamar à
            Autoridade Nacional de Proteção de Dados (ANPD).
          </p>
        </Section>

        <Section title="Mudanças nesta política">
          <p>
            Se mudarmos a forma como tratamos seus dados, atualizaremos esta página e a data no
            topo.
          </p>
        </Section>
      </article>
    </main>
  );
}
